/**
 * Client WebSocket pour la Grok Voice Agent API (protocole compatible
 * OpenAI Realtime) : wss://api.x.ai/v1/realtime
 *
 * SECURITE : la cle API xAI ne vit JAMAIS ici. Le navigateur demande un
 * jeton ephemere a notre proxy (/api/voice-token, voir server/voice-proxy.mjs)
 * qui lit XAI_API_KEY dans son environnement et appelle
 * POST https://api.x.ai/v1/realtime/client_secrets. Le jeton (quelques
 * minutes) est passe en sous-protocole WebSocket : `xai-client-secret.<jeton>`.
 *
 * ETAT : pret mais non execute dans cette iteration (aucune cle fournie,
 * aucun appel payant). Active seulement si /api/voice-status repond live=true.
 */
import type { VoiceEngine, VoiceEvents, VoiceState, WorkstationToolCall } from './types.js';
import { WORKSTATION_TOOLS } from './types.js';

const REALTIME_URL = 'wss://api.x.ai/v1/realtime';
const MODEL = 'grok-voice-latest';
const SAMPLE_RATE = 24000;

export const NACRE_INSTRUCTIONS = [
  "Tu es Nacre, l'orbe vocal d'un poste de travail spatial dans un casque Meta Quest 3.",
  "Tu reponds en francais, brievement, a l'oral.",
  "Tu orchestres les panneaux (conversation, dashboard, platform, journal, agent-scribe, agent-eclaireur) avec les outils fournis,",
  "et tu aides a assembler de nouvelles plateformes d'agents.",
].join(' ');

export class GrokRealtimeVoice implements VoiceEngine {
  readonly mode = 'live' as const;
  state: VoiceState = 'idle';
  private ws: WebSocket | null = null;
  private audio: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private playhead = 0;
  private userText = '';
  private assistantText = '';

  constructor(
    private readonly events: VoiceEvents,
    private readonly tokenEndpoint = '/api/voice-token',
  ) {}

  private set(state: VoiceState, detail?: string) {
    this.state = state;
    this.events.onState(state, detail);
  }

  async toggle(): Promise<void> {
    if (this.ws) return this.stop();
    await this.start();
  }

  private async start() {
    this.set('connecting');
    try {
      // Micro et jeton en parallele (recommandation xAI : latence percue).
      const [stream, token] = await Promise.all([
        navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }),
        this.fetchToken(),
      ]);
      this.stream = stream;
      this.audio = new AudioContext({ sampleRate: SAMPLE_RATE });
      this.ws = new WebSocket(`${REALTIME_URL}?model=${MODEL}`, [`xai-client-secret.${token}`]);
      this.ws.onopen = () => {
        this.send({
          type: 'session.update',
          session: {
            voice: 'eve',
            instructions: NACRE_INSTRUCTIONS,
            turn_detection: { type: 'server_vad' },
            tools: WORKSTATION_TOOLS,
          },
        });
        this.startMic();
        this.set('listening');
      };
      this.ws.onmessage = (m) => this.onEvent(JSON.parse(m.data as string));
      this.ws.onerror = () => this.set('error', 'WebSocket');
      this.ws.onclose = () => this.cleanup();
    } catch (err) {
      this.cleanup();
      this.set('error', String(err));
    }
  }

  private async fetchToken(): Promise<string> {
    const res = await fetch(this.tokenEndpoint, { method: 'POST' });
    if (!res.ok) throw new Error(`jeton vocal indisponible (${res.status})`);
    const body = (await res.json()) as { value?: string };
    if (!body.value) throw new Error('jeton vocal vide');
    return body.value;
  }

  private startMic() {
    if (!this.audio || !this.stream) return;
    const source = this.audio.createMediaStreamSource(this.stream);
    // ScriptProcessor : simple pour la v0 ; passer a un AudioWorklet ensuite.
    this.processor = this.audio.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (e) => {
      const f32 = e.inputBuffer.getChannelData(0);
      const pcm = new Int16Array(f32.length);
      for (let i = 0; i < f32.length; i++) pcm[i] = Math.max(-1, Math.min(1, f32[i])) * 0x7fff;
      this.send({ type: 'input_audio_buffer.append', audio: toBase64(pcm.buffer) });
    };
    source.connect(this.processor);
    this.processor.connect(this.audio.destination);
  }

  private onEvent(ev: Record<string, any>) {
    switch (ev.type) {
      case 'input_audio_buffer.speech_started':
        this.set('listening');
        this.userText = '';
        break;
      case 'conversation.item.input_audio_transcription.delta':
        this.userText += ev.delta ?? '';
        this.events.onUserTranscript(this.userText, false);
        break;
      case 'conversation.item.input_audio_transcription.completed':
        this.events.onUserTranscript(ev.transcript ?? this.userText, true);
        this.set('thinking');
        break;
      case 'response.output_audio_transcript.delta':
      case 'response.audio_transcript.delta':
        this.assistantText += ev.delta ?? '';
        this.events.onAssistantTranscript(this.assistantText, false);
        break;
      case 'response.output_audio_transcript.done':
      case 'response.audio_transcript.done':
        this.events.onAssistantTranscript(ev.transcript ?? this.assistantText, true);
        this.assistantText = '';
        break;
      case 'response.output_audio.delta':
      case 'response.audio.delta':
        this.set('speaking');
        this.play(ev.delta);
        break;
      case 'response.function_call_arguments.done': {
        let args: unknown = {};
        try { args = JSON.parse(ev.arguments || '{}'); } catch { /* ignore */ }
        const output = this.events.onToolCall({ name: ev.name, args } as WorkstationToolCall);
        this.send({ type: 'conversation.item.create', item: { type: 'function_call_output', call_id: ev.call_id, output } });
        // xAI conseille d'attendre la fin de lecture audio avant response.create.
        const delay = Math.max(0, (this.playhead - (this.audio?.currentTime ?? 0)) * 1000);
        setTimeout(() => this.send({ type: 'response.create' }), delay);
        break;
      }
      case 'response.done':
        if (this.state !== 'error') this.set('listening');
        break;
      case 'error':
        this.events.onLog(`erreur voix : ${ev.error?.message ?? 'inconnue'}`);
        this.set('error', ev.error?.message);
        break;
    }
  }

  private play(b64: string) {
    if (!this.audio) return;
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    const pcm = new Int16Array(bytes.buffer);
    const buf = this.audio.createBuffer(1, pcm.length, SAMPLE_RATE);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) ch[i] = pcm[i] / 0x8000;
    const src = this.audio.createBufferSource();
    src.buffer = buf;
    src.connect(this.audio.destination);
    this.playhead = Math.max(this.playhead, this.audio.currentTime);
    src.start(this.playhead);
    this.playhead += buf.duration;
  }

  private send(obj: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(obj));
  }

  private stop() {
    this.ws?.close();
    this.cleanup();
  }

  private cleanup() {
    this.processor?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    void this.audio?.close();
    this.ws = null;
    this.processor = null;
    this.stream = null;
    this.audio = null;
    if (this.state !== 'error') this.set('idle');
  }

  dispose(): void {
    this.stop();
  }
}

function toBase64(buf: ArrayBuffer): string {
  let s = '';
  const bytes = new Uint8Array(buf);
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
