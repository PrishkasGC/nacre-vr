/**
 * Moteur vocal SIMULE : aucun micro, aucun reseau. Rejoue des tours
 * scenarises (transcriptions progressives + appels d'outils) pour faire
 * vivre le poste tant qu'aucune cle xAI n'est configuree cote serveur.
 */
import type { VoiceEngine, VoiceEvents, VoiceState, WorkstationToolCall } from './types.js';

interface Turn {
  user: string;
  assistant: string;
  tools: WorkstationToolCall[];
}

const SCRIPT: Turn[] = [
  {
    user: 'Nacre, montre-moi le tableau de bord et le journal.',
    assistant: "Voila. Deux agents actifs, et tes notes sont dans le journal.",
    tools: [
      { name: 'open_panel', args: { panel: 'dashboard' } },
      { name: 'open_panel', args: { panel: 'journal' } },
    ],
  },
  {
    user: 'Assemble une plateforme de veille avec Scribe et Eclaireur, et note-le.',
    assistant: "C'est assemble : Eclaireur cherche, Scribe synthetise. Je l'ai ajoute a tes notes.",
    tools: [
      { name: 'open_panel', args: { panel: 'platform' } },
      { name: 'assemble_platform', args: { name: 'Veille', agents: ['Scribe', 'Eclaireur'] } },
      { name: 'set_agent_status', args: { agent: 'eclaireur', status: 'Recherche en cours' } },
      { name: 'add_note', args: { text: 'Plateforme Veille assemblee : 2 agents' } },
    ],
  },
  {
    user: 'Delegue a Scribe la synthese de la semaine, puis publie la plateforme.',
    assistant: "Scribe prepare la synthese. La publication attend ta confirmation : dis oui, ou touche Confirmer.",
    tools: [
      { name: 'delegate_task', args: { agent: 'scribe', task: 'Synthese de la semaine' } },
      { name: 'propose_publish', args: { platform: 'Veille' } },
    ],
  },
  {
    user: 'Ouvre l Admin, montre-moi les couts du Banquier puis lance l analyse Performance.',
    assistant: "Le Banquier signale un seuil de 80 % franchi sur le budget fictif. Voici quatre recommandations : rien ne sera applique sans ta validation.",
    tools: [
      { name: 'open_admin', args: { tab: 'banquier' } },
      { name: 'analyze_performance', args: {} },
    ],
  },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class SimulatedVoice implements VoiceEngine {
  readonly mode = 'simulated' as const;
  state: VoiceState = 'idle';
  private turn = 0;
  private running = false;

  constructor(private readonly events: VoiceEvents) {}

  private set(state: VoiceState, detail?: string) {
    this.state = state;
    this.events.onState(state, detail);
  }

  async toggle(): Promise<void> {
    if (this.running) return; // un tour a la fois
    this.running = true;
    const t = SCRIPT[this.turn % SCRIPT.length];
    this.turn++;
    try {
      this.set('listening');
      await this.stream(t.user, (s, f) => this.events.onUserTranscript(s, f), 90);
      this.set('thinking');
      await wait(500);
      for (const call of t.tools) {
        const out = this.events.onToolCall(call);
        this.events.onLog(`outil ${call.name} -> ${out} (simule)`);
        await wait(220);
      }
      this.set('speaking');
      await this.stream(t.assistant, (s, f) => this.events.onAssistantTranscript(s, f), 70);
      await wait(400);
    } finally {
      this.set('idle');
      this.running = false;
    }
  }

  private async stream(text: string, emit: (s: string, final: boolean) => void, msPerWord: number) {
    const words = text.split(' ');
    for (let i = 1; i <= words.length; i++) {
      emit(words.slice(0, i).join(' '), i === words.length);
      await wait(msPerWord + Math.random() * msPerWord);
    }
  }

  dispose(): void {
    this.running = false;
  }
}
