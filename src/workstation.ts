/**
 * Poste multi-ecran spatial NACRE : fenetres deplacables (poignee),
 * redimensionnables (+/-), fermables (x) et rouvrables (dock), orbe vocal
 * central qui orchestre le tout via des appels d'outils.
 */
import {
  createSystem,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  Pressed,
  SRGBColorSpace,
  TextureLoader,
  UIKitMLAsset,
  VisibilityState,
} from '@iwsdk/core';
import { NacreWindow, VoiceOrb } from './components.js';
import { AdminController } from './admin.js';
import { NACRE } from './nacre.scene-asset.js';
import { createVoiceEngine, type VoiceEngine, type VoiceState, type WorkstationToolCall } from './voice/index.js';

const AGENTS: Record<string, { kind: string; name: string; role: string; tools: [string, string, string] }> = {
  'agent-scribe': { kind: 'AGENT - SYNTHESE', name: 'Scribe', role: 'Redige les syntheses.', tools: ['notes.write', 'resume', 'docs.read'] },
  'agent-eclaireur': { kind: 'AGENT - RECHERCHE', name: 'Eclaireur', role: 'Explore et rapporte.', tools: ['web.search', 'rss.read', 'veille'] },
};

const STATE_LABEL: Record<VoiceState, [string, string, string]> = {
  idle: ['PRETE', "Touchez l'orbe nacre pour parler.", NACRE.sarcelle],
  connecting: ['CONNEXION', 'Ouverture de la session vocale...', NACRE.marine],
  listening: ['ECOUTE', 'Je vous ecoute.', NACRE.champagne],
  thinking: ['REFLEXION', 'Nacre orchestre les agents...', NACRE.lilas],
  speaking: ['REPONSE', 'Nacre repond.', NACRE.perle],
  error: ['ERREUR', 'Voix indisponible, retour au mode simule.', NACRE.peche],
};

type El = { setProperties(p: Record<string, unknown>): void; addEventListener(t: string, f: () => void): void };

export class WorkstationSystem extends createSystem({
  windows: { required: [NacreWindow] },
  orbPressed: { required: [VoiceOrb, Pressed] },
  orb: { required: [VoiceOrb] },
}) {
  private wins = new Map<string, Object3D>();
  admin: AdminController | null = null;
  private panels = new Map<string, UIKitMLAsset>();
  private voice: VoiceEngine | null = null;
  private voiceState: VoiceState = 'idle';
  private log: { t: string; m: string }[] = [];
  private time = 0;
  private orbObj: Object3D | null = null;
  private haloMat: MeshStandardMaterial | null = null;
  private pearlMat: MeshPhysicalMaterial | null = null;

  init(): void {
    for (const e of this.queries.windows.entities) {
      const key = e.getValue(NacreWindow, 'key') as string;
      if (!key || !e.object3D) continue;
      this.wins.set(key, e.object3D);
      const panel = this.world.getSceneObject<UIKitMLAsset>(`panel-${key}`);
      if (panel) {
        this.panels.set(key, panel);
        this.wirePanel(key, panel);
      }
    }
    for (const [key, a] of Object.entries(AGENTS)) {
      const p = this.panels.get(key);
      if (!p) continue;
      this.text(p, 'agent-kind', a.kind);
      this.text(p, 'agent-name', a.name);
      this.text(p, 'agent-role', a.role);
      a.tools.forEach((t, i) => this.text(p, `agent-tool-${i + 1}`, t));
    }

    const dock = this.world.getSceneObject<UIKitMLAsset>('dock');
    if (dock) {
      for (const key of ['conversation', 'dashboard', 'platform', 'journal']) {
        this.on(dock, `dock-${key}`, () => this.open(key));
      }
      this.on(dock, 'dock-agents', () => { this.open('agent-scribe'); this.open('agent-eclaireur'); });
      this.on(dock, 'dock-notes', () => this.open('journal'));
      this.on(dock, 'dock-admin', () => this.open('admin'));
    }

    for (const e of this.queries.orb.entities) this.bindOrb(e.object3D ?? null);
    this.queries.orbPressed.subscribe('qualify', () => void this.voice?.toggle());
    // Panneau Admin (ferme au depart, ouvert depuis le dock ou la voix)
    this.admin = new AdminController({
      wins: this.wins,
      panels: this.panels,
      log: (m) => this.addLog(m),
      open: (k) => this.open(k),
      halo: () => this.haloMat,
    });
    this.admin.init();
    const adminWin = this.wins.get('admin');
    if (adminWin) adminWin.visible = false;

    const plat = this.panels.get('platform');
    if (plat) {
      this.on(plat, 'btn-confirm-yes', () => this.confirm(true));
      this.on(plat, 'btn-confirm-no', () => this.confirm(false));
      this.on(plat, 'btn-assemble', () => this.runTool({ name: 'propose_publish', args: { platform: 'Veille' } }));
    }

    const conv = this.panels.get('conversation');
    if (conv) this.on(conv, 'btn-mic', () => void this.voice?.toggle());

    void createVoiceEngine({
      onState: (s) => this.setVoiceState(s),
      onUserTranscript: (t) => conv && this.text(conv, 'conv-user', t),
      onAssistantTranscript: (t) => conv && this.text(conv, 'conv-ai', t),
      onToolCall: (c) => this.runTool(c),
      onLog: (m) => this.addLog(m),
    }).then((v) => {
      this.voice = v;
      this.addLog(v.mode === 'live' ? 'Voix Grok temps reel connectee au proxy' : 'Mode voix SIMULE (aucune cle xAI)');
      this.setVoiceState('idle');
      // Pilotage pour les captures : ?demo=1 joue un tour scenarise.
      if (new URLSearchParams(location.search).get('demo') === '1') setTimeout(() => void v.toggle(), 1500);
    });

    // Fond NACRE (bg-nacre des maquettes) en vue navigateur uniquement :
    // en XR (mode AR) le fond reste transparent pour laisser voir le passthrough.
    const bg = new TextureLoader().load(`${import.meta.env.BASE_URL}textures/bg-nacre-wide.png`);
    bg.colorSpace = SRGBColorSpace;
    this.cleanupFuncs.push(
      this.world.visibilityState.subscribe((v) => {
        this.scene.background = v === VisibilityState.NonImmersive ? bg : null;
      }),
    );

    (window as unknown as Record<string, unknown>).nacre = {
      enterXR: () => this.world.launchXR(),
      exitXR: () => this.world.exitXR(),
      toggleVoice: () => this.voice?.toggle(),
      open: (k: string) => this.open(k),
      close: (k: string) => this.close(k),
      resize: (k: string, f: number) => this.resize(k, f),
      state: () => this.voiceState,
      adminTab: (t: string) => { this.open('admin'); this.admin?.showTab(t); },
      analyze: () => this.admin?.analyze(),
      undo: () => this.admin?.undo(),
    };
  }

  private wirePanel(key: string, panel: UIKitMLAsset) {
    this.on(panel, 'btn-close', () => this.close(key));
    this.on(panel, 'btn-grow', () => this.resize(key, 1.15));
    this.on(panel, 'btn-shrink', () => this.resize(key, 1 / 1.15));
  }

  private on(doc: UIKitMLAsset, id: string, fn: () => void) {
    const el = doc.getElementById(id) as unknown as El | undefined;
    if (!el) return;
    el.addEventListener('click', fn);
    this.cleanupFuncs.push(() => (el as unknown as { removeEventListener(t: string, f: () => void): void }).removeEventListener('click', fn));
  }

  private text(doc: UIKitMLAsset, id: string, text: string) {
    (doc.getElementById(id) as unknown as El | undefined)?.setProperties({ text });
  }

  private resolve(k: string) {
    const key = k.toLowerCase();
    if (this.wins.has(key)) return key;
    if (this.wins.has(`agent-${key}`)) return `agent-${key}`;
    return [...this.wins.keys()].find((w) => w.includes(key)) ?? key;
  }

  open(k: string) {
    const key = this.resolve(k);
    const w = this.wins.get(key);
    if (!w) return `panneau inconnu : ${k}`;
    w.visible = true;
    this.addLog(`Panneau ouvert : ${key}`);
    return 'ok';
  }

  close(k: string) {
    const key = this.resolve(k);
    const w = this.wins.get(key);
    if (!w) return `panneau inconnu : ${k}`;
    w.visible = false;
    this.addLog(`Panneau ferme : ${key} (dock pour rouvrir)`);
    return 'ok';
  }

  resize(k: string, factor: number) {
    const key = this.resolve(k);
    const w = this.wins.get(key);
    if (!w) return `panneau inconnu : ${k}`;
    const s = Math.min(1.8, Math.max(0.6, w.scale.x * factor));
    w.scale.setScalar(s);
    this.addLog(`Panneau ${key} : echelle ${s.toFixed(2)}`);
    return 'ok';
  }

  private runTool(c: WorkstationToolCall): string {
    switch (c.name) {
      case 'open_panel': return this.open(c.args.panel);
      case 'close_panel': return this.close(c.args.panel);
      case 'resize_panel': return this.resize(c.args.panel, c.args.factor);
      case 'assemble_platform': {
        const p = this.panels.get('platform');
        if (p) this.text(p, 'btn-assemble-label', 'Assemblee');
        this.addLog(`Plateforme ${c.args.name} : ${c.args.agents.join(' + ')}`);
        return 'ok';
      }
      case 'set_agent_status': {
        const p = this.panels.get(this.resolve(c.args.agent));
        if (p) this.text(p, 'agent-status', c.args.status);
        return 'ok';
      }
      case 'add_note': {
        this.notes.push(c.args.text);
        this.renderNotes();
        this.open('journal');
        this.addLog(`Note ajoutee : ${c.args.text}`);
        return 'ok';
      }
      case 'delegate_task': {
        const key = this.resolve(c.args.agent);
        const p = this.panels.get(key);
        if (p) this.text(p, 'agent-status', `Delegue : ${c.args.task}`);
        this.open(key);
        this.addLog(`Tache deleguee a ${key.replace('agent-', '')} : ${c.args.task}`);
        return 'ok';
      }
      case 'propose_publish': {
        this.pending = `Publier la plateforme ${c.args.platform} ?`;
        const p = this.panels.get('platform');
        if (p) {
          this.text(p, 'confirm-text', this.pending);
          this.prop(p, 'confirm-card', { display: 'flex' });
        }
        this.open('platform');
        this.addLog(`Publication de ${c.args.platform} : en attente de confirmation`);
        return 'awaiting_confirmation';
      }
      case 'confirm_action': return this.confirm(c.args.accept);
      case 'open_admin': {
        this.open('admin');
        this.admin?.showTab(c.args.tab);
        return 'ok';
      }
      case 'analyze_performance': {
        this.admin?.analyze();
        return 'ok';
      }
      default: return 'outil inconnu';
    }
  }

  private notes = ['Plateforme Veille : Eclaireur en entree, Scribe en sortie', 'Revoir le ton des syntheses'];
  private pending: string | null = null;

  private prop(doc: UIKitMLAsset, id: string, props: Record<string, unknown>) {
    (doc.getElementById(id) as unknown as El | undefined)?.setProperties(props);
  }

  private renderNotes() {
    const j = this.panels.get('journal');
    if (!j) return;
    const last = this.notes.slice(-3);
    for (let i = 0; i < 3; i++) this.text(j, `note-${i}`, last[i] ?? '-');
    this.text(j, 'notes-count', String(this.notes.length));
  }

  private confirm(accept: boolean): string {
    if (!this.pending) return 'rien a confirmer';
    const p = this.panels.get('platform');
    if (p) this.prop(p, 'confirm-card', { display: 'none' });
    if (accept) {
      if (p) this.text(p, 'btn-assemble-label', 'Publiee');
      this.addLog('Publication confirmee (simule)');
    } else {
      this.addLog('Publication annulee');
    }
    this.pending = null;
    return accept ? 'confirme' : 'annule';
  }

  private addLog(m: string) {
    const d = new Date();
    const t = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    this.log.unshift({ t, m });
    this.log = this.log.slice(0, 4);
    const j = this.panels.get('journal');
    if (!j) return;
    this.log.forEach((e, i) => { this.text(j, `log-t-${i}`, e.t); this.text(j, `log-m-${i}`, e.m); });
  }

  private setVoiceState(s: VoiceState) {
    this.voiceState = s;
    const [label, live, color] = STATE_LABEL[s];
    const mode = this.voice?.mode === 'live' ? 'VOIX GROK' : 'VOIX SIMULEE';
    const conv = this.panels.get('conversation');
    if (conv) {
      this.text(conv, 'conv-state', `${mode} - ${label}`);
      this.text(conv, 'conv-live', live);
      (conv.getElementById('conv-state-dot') as unknown as El | undefined)?.setProperties({ backgroundColor: color });
    }
    const dock = this.world.getSceneObject<UIKitMLAsset>('dock');
    if (dock) this.text(dock, 'dock-state', label);
    this.haloMat?.color.set(color);
    this.haloMat?.emissive.set(color);
  }

  private bindOrb(obj: Object3D | null) {
    this.orbObj = obj;
    obj?.traverse((c) => {
      if (!(c instanceof Mesh)) return;
      const m = (c.material as MeshStandardMaterial).clone();
      c.material = m;
      if (c.name === 'halo') this.haloMat = m;
      if (c.name === 'pearl') this.pearlMat = m as MeshPhysicalMaterial;
    });
  }

  update(delta: number): void {
    this.time += delta;
    if (!this.orbObj) return;
    const active = this.voiceState !== 'idle';
    const speed = this.voiceState === 'speaking' ? 7 : this.voiceState === 'listening' ? 4 : 1.4;
    const amp = active ? 0.06 : 0.025;
    this.orbObj.scale.setScalar(1 + Math.sin(this.time * speed) * amp);
    const halo = this.orbObj.getObjectByName('halo');
    if (halo) { halo.rotation.x = Math.PI / 2 + Math.sin(this.time * 0.6) * 0.25; halo.rotation.z += delta * (active ? 1.2 : 0.3); }
    if (this.pearlMat) this.pearlMat.emissiveIntensity = active ? 0.25 + Math.sin(this.time * speed) * 0.1 : 0.08;
    if (this.haloMat) this.haloMat.emissiveIntensity = active ? 1.4 : 0.6;
  }
}

