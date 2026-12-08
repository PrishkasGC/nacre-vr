import { GrokRealtimeVoice } from './grok-realtime.js';
import { SimulatedVoice } from './simulated-voice.js';
import type { VoiceEngine, VoiceEvents } from './types.js';

/**
 * Production (GitHub Pages) is a static host: no voice proxy and no API key,
 * so the engine is always simulated. In dev, 'live' is used only when the
 * local proxy reports a configured key (GET /api/voice-status -> { live: true }).
 * ?voice=sim or VITE_VOICE_MODE=simulated forces the simulated engine.
 */
export async function createVoiceEngine(events: VoiceEvents): Promise<VoiceEngine> {
  const forceSim =
    import.meta.env.PROD ||
    import.meta.env.VITE_VOICE_MODE === 'simulated' ||
    new URLSearchParams(location.search).get('voice') === 'sim';
  if (!forceSim) {
    try {
      const res = await fetch('/api/voice-status', { cache: 'no-store' });
      if (res.ok && ((await res.json()) as { live?: boolean }).live) return new GrokRealtimeVoice(events);
    } catch {
      /* pas de proxy : simule */
    }
  }
  return new SimulatedVoice(events);
}
export type { VoiceEngine, VoiceEvents, VoiceState, WorkstationToolCall } from './types.js';
