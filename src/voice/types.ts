/** Contrat commun aux deux moteurs vocaux (simule / Grok temps reel). */
export type VoiceState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'error';

/** Outils que la voix peut appeler pour orchestrer le poste spatial. */
export type WorkstationToolCall =
  | { name: 'open_panel'; args: { panel: string } }
  | { name: 'close_panel'; args: { panel: string } }
  | { name: 'resize_panel'; args: { panel: string; factor: number } }
  | { name: 'assemble_platform'; args: { name: string; agents: string[] } }
  | { name: 'set_agent_status'; args: { agent: string; status: string } }
  | { name: 'add_note'; args: { text: string } }
  | { name: 'delegate_task'; args: { agent: string; task: string } }
  | { name: 'propose_publish'; args: { platform: string } }
  | { name: 'confirm_action'; args: { accept: boolean } }
  | { name: 'open_admin'; args: { tab: 'banquier' | 'interface' | 'performance' } }
  | { name: 'analyze_performance'; args: Record<string, never> };

export interface VoiceEvents {
  onState(state: VoiceState, detail?: string): void;
  onUserTranscript(text: string, final: boolean): void;
  onAssistantTranscript(text: string, final: boolean): void;
  /** Retourne le resultat renvoye au modele (function_call_output). */
  onToolCall(call: WorkstationToolCall): string;
  onLog(message: string): void;
}

export interface VoiceEngine {
  readonly mode: 'simulated' | 'live';
  readonly state: VoiceState;
  /** Appui sur l'orbe : demarre ou arrete l'ecoute. */
  toggle(): Promise<void>;
  dispose(): void;
}

/** Declarations d'outils au format Realtime (session.update.tools). */
export const WORKSTATION_TOOLS = [
  {
    type: 'function',
    name: 'open_panel',
    description: "Ouvre un panneau du poste spatial (conversation, dashboard, platform, journal, agent-scribe, agent-eclaireur).",
    parameters: { type: 'object', properties: { panel: { type: 'string' } }, required: ['panel'] },
  },
  {
    type: 'function',
    name: 'close_panel',
    description: 'Ferme un panneau du poste spatial.',
    parameters: { type: 'object', properties: { panel: { type: 'string' } }, required: ['panel'] },
  },
  {
    type: 'function',
    name: 'resize_panel',
    description: 'Agrandit (factor > 1) ou reduit (factor < 1) un panneau.',
    parameters: {
      type: 'object',
      properties: { panel: { type: 'string' }, factor: { type: 'number' } },
      required: ['panel', 'factor'],
    },
  },
  {
    type: 'function',
    name: 'assemble_platform',
    description: "Assemble une nouvelle plateforme d'agents a partir d'une liste d'agents.",
    parameters: {
      type: 'object',
      properties: { name: { type: 'string' }, agents: { type: 'array', items: { type: 'string' } } },
      required: ['name', 'agents'],
    },
  },
  {
    type: 'function',
    name: 'set_agent_status',
    description: "Met a jour l'etat affiche d'un agent.",
    parameters: {
      type: 'object',
      properties: { agent: { type: 'string' }, status: { type: 'string' } },
      required: ['agent', 'status'],
    },
  },
  {
    type: 'function',
    name: 'add_note',
    description: "Ajoute une note a la memoire du poste (carnet de notes).",
    parameters: { type: 'object', properties: { text: { type: 'string' } }, required: ['text'] },
  },
  {
    type: 'function',
    name: 'delegate_task',
    description: "Confie une tache a un agent specialiste (scribe, eclaireur).",
    parameters: { type: 'object', properties: { agent: { type: 'string' }, task: { type: 'string' } }, required: ['agent', 'task'] },
  },
  {
    type: 'function',
    name: 'propose_publish',
    description: "Prepare la publication d'une plateforme et demande une confirmation (rien n'est publie sans confirmation).",
    parameters: { type: 'object', properties: { platform: { type: 'string' } }, required: ['platform'] },
  },
  {
    type: 'function',
    name: 'confirm_action',
    description: "Confirme (accept=true) ou annule (accept=false) l'action en attente de confirmation.",
    parameters: { type: 'object', properties: { accept: { type: 'boolean' } }, required: ['accept'] },
  },
  {
    type: 'function',
    name: 'open_admin',
    description: "Ouvre le panneau Admin sur un onglet (banquier, interface, performance).",
    parameters: { type: 'object', properties: { tab: { type: 'string', enum: ['banquier', 'interface', 'performance'] } }, required: ['tab'] },
  },
  {
    type: 'function',
    name: 'analyze_performance',
    description: "Lance l'analyse de l'agent Performance et affiche ses recommandations.",
    parameters: { type: 'object', properties: {} },
  },
] as const;
