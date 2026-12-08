/**
 * Panneau Admin (3 agents), en donnees simulees :
 *  - Banquier   : couts fictifs, budget mensuel, seuils d'alerte 50/80/100 %.
 *  - Interface  : disposition arc/grille, taille, opacite, accent NACRE, ajout/retrait de panneau, Annuler.
 *  - Performance: recommandations classees (performance, couts, securite, confidentialite), Valider / Refuser.
 * Rien n'est applique sans action de l'utilisateur (bouton) ; chaque action est journalisee.
 */
import { Color, Mesh, MeshStandardMaterial, Object3D, UIKitMLAsset } from '@iwsdk/core';
import { NACRE } from './nacre.scene-asset.js';

type El = { setProperties(p: Record<string, unknown>): void; addEventListener(t: string, f: () => void): void };

export interface AdminHost {
  wins: Map<string, Object3D>;
  panels: Map<string, UIKitMLAsset>;
  log(m: string): void;
  open(k: string): void;
  halo(): MeshStandardMaterial | null;
}

interface Snapshot {
  label: string;
  layout: 'arc' | 'grid';
  scale: number;
  opacity: number;
  accent: string;
  hidden: string[];
  transforms: Record<string, { p: [number, number, number]; q: [number, number, number, number] }>;
}

interface Reco {
  cat: string;
  text: string;
  impact: string;
  state: 'pending' | 'validated' | 'refused' | 'already';
  apply?: () => string;
}

const LAYOUT_KEYS = ['journal', 'dashboard', 'conversation', 'platform', 'agent-scribe', 'agent-eclaireur'];

export class AdminController {
  // Banquier (donnees fictives)
  private budget = 25;
  private monthSpent = 21.3;
  private thresholds = [50, 80, 100];
  private lastAlert = -1;

  // Interface
  private layout: 'arc' | 'grid' = 'arc';
  private scale = 1;
  private opacity = 1;
  private accent: string = NACRE.champagne;
  private hidden = new Set<string>();
  private history: Snapshot[] = [];
  private arcTransforms: Snapshot['transforms'] = {};

  // Performance
  private analyzed = false;
  private recos: Reco[] = [];
  idleThrottle = false;
  tokenTtl = 300;

  constructor(private host: AdminHost) {
    for (const k of LAYOUT_KEYS) {
      const w = host.wins.get(k);
      if (!w) continue;
      this.arcTransforms[k] = {
        p: [w.position.x, w.position.y, w.position.z],
        q: [w.quaternion.x, w.quaternion.y, w.quaternion.z, w.quaternion.w],
      };
    }
    this.recos = [
      { cat: 'PERFORMANCE', text: 'Reduire la frequence de rendu des panneaux inactifs (30 -> 10 i/s).', impact: 'impact moyen', state: 'pending',
        apply: () => { this.idleThrottle = true; return 'panneaux inactifs rafraichis 1 image sur 3'; } },
      { cat: 'COUTS', text: 'Basculer Eclaireur sur un modele moins cher pour la veille.', impact: '-30 % cout agent', state: 'pending',
        apply: () => { this.monthSpent = Math.round(this.monthSpent * 0.94 * 100) / 100; this.renderBanquier(); return 'modele Eclaireur : economique (simule)'; } },
      { cat: 'SECURITE', text: 'Raccourcir la duree du jeton ephemere voix (300 s -> 120 s).', impact: 'fenetre reduite', state: 'pending',
        apply: () => { this.tokenTtl = 120; return 'TTL jeton : 120 s (a reporter dans VOICE_TOKEN_TTL du proxy)'; } },
      { cat: 'CONFIDENTIALITE', text: 'Retirer la telemetrie @meta-quest/metavr.', impact: 'deja retire', state: 'already' },
    ];
  }

  private a(): UIKitMLAsset | undefined { return this.host.panels.get('admin'); }

  private text(id: string, t: string) { (this.a()?.getElementById(id) as unknown as El | undefined)?.setProperties({ text: t }); }
  private prop(id: string, p: Record<string, unknown>) { (this.a()?.getElementById(id) as unknown as El | undefined)?.setProperties(p); }
  private on(id: string, f: () => void) { (this.a()?.getElementById(id) as unknown as El | undefined)?.addEventListener('click', f); }

  init() {
    for (const t of ['banquier', 'interface', 'performance']) this.on(`tab-${t}`, () => this.showTab(t));
    this.on('budget-minus', () => this.setBudget(this.budget - 5));
    this.on('budget-plus', () => this.setBudget(this.budget + 5));
    this.on('lay-arc', () => this.change('Disposition : arc', () => { this.layout = 'arc'; }));
    this.on('lay-grid', () => this.change('Disposition : grille', () => { this.layout = 'grid'; }));
    this.on('size-minus', () => this.change('Taille -', () => { this.scale = Math.max(0.6, this.scale / 1.1); }));
    this.on('size-plus', () => this.change('Taille +', () => { this.scale = Math.min(1.6, this.scale * 1.1); }));
    this.on('op-minus', () => this.change('Opacite -', () => { this.opacity = Math.max(0.35, this.opacity - 0.15); }));
    this.on('op-plus', () => this.change('Opacite +', () => { this.opacity = Math.min(1, this.opacity + 0.15); }));
    for (const [k, hex] of Object.entries(NACRE)) {
      if (['encre', 'sable', 'perle'].includes(k)) continue;
      this.on(`accent-${k}`, () => this.change(`Accent : ${k}`, () => { this.accent = hex; }));
    }
    this.on('panel-remove', () => this.change('Panneau retire : Eclaireur', () => { this.hidden.add('agent-eclaireur'); }));
    this.on('panel-add', () => this.change('Panneau ajoute : Eclaireur', () => { this.hidden.delete('agent-eclaireur'); }));
    this.on('iface-undo', () => this.undo());
    this.on('perf-analyze', () => this.analyze());
    for (let i = 0; i < this.recos.length; i++) {
      this.on(`reco-yes-${i}`, () => this.validate(i));
      this.on(`reco-no-${i}`, () => this.refuse(i));
    }
    this.renderBanquier();
    this.renderInterface();
    this.renderPerf();
    this.showTab('banquier');
    // Alerte de seuil au demarrage si le budget fictif est deja depasse
    this.checkThreshold(true);
  }

  showTab(t: string) {
    for (const s of ['banquier', 'interface', 'performance']) {
      this.prop(`sec-${s}`, { display: s === t ? 'flex' : 'none' });
      this.prop(`tab-${s}`, { backgroundColor: s === t ? NACRE.champagne : NACRE.perle });
    }
  }

  // ---------- Banquier ----------
  private setBudget(v: number) {
    this.budget = Math.max(5, v);
    this.host.log(`Banquier : budget mensuel ${this.budget.toFixed(2).replace('.', ',')} EUR (fictif)`);
    this.renderBanquier();
    this.checkThreshold(false);
  }

  private renderBanquier() {
    const pct = Math.round((this.monthSpent / this.budget) * 100);
    const eur = (v: number) => `${v.toFixed(2).replace('.', ',')} EUR`;
    this.text('budget-value', eur(this.budget));
    this.text('budget-used', `Consomme : ${pct} % (${eur(this.monthSpent)})`);
    this.text('cost-month', eur(this.monthSpent));
    const crossed = this.thresholds.filter((t) => pct >= t);
    const top = crossed.length ? crossed[crossed.length - 1] : 0;
    this.thresholds.forEach((t, i) => {
      const base = [NACRE.sarcelle, NACRE.champagne, NACRE.peche][i];
      this.prop(`thr-${i}`, { backgroundColor: pct >= t ? NACRE.peche : base });
    });
    this.text('budget-alert', top ? `Seuil ${top} % franchi (donnees fictives)` : 'Aucun seuil franchi (donnees fictives)');
    this.prop('budget-alert', { color: top >= 100 ? NACRE.peche : top >= 80 ? NACRE.champagne : NACRE.sable });
  }

  private checkThreshold(silent: boolean) {
    const pct = (this.monthSpent / this.budget) * 100;
    const crossed = this.thresholds.filter((t) => pct >= t);
    const top = crossed.length ? crossed[crossed.length - 1] : 0;
    if (top !== this.lastAlert) {
      this.lastAlert = top;
      if (top) {
        this.host.log(`Alerte Banquier : seuil ${top} % du budget franchi (fictif)`);
        this.host.halo()?.color.set(top >= 100 ? NACRE.peche : NACRE.champagne);
        this.host.halo()?.emissive.set(top >= 100 ? NACRE.peche : NACRE.champagne);
      } else if (!silent) {
        this.host.log('Banquier : budget repasse sous les seuils (fictif)');
      }
    }
  }

  // ---------- Interface ----------
  private snapshot(label: string): Snapshot {
    const transforms: Snapshot['transforms'] = {};
    for (const k of LAYOUT_KEYS) {
      const w = this.host.wins.get(k);
      if (!w) continue;
      transforms[k] = { p: [w.position.x, w.position.y, w.position.z], q: [w.quaternion.x, w.quaternion.y, w.quaternion.z, w.quaternion.w] };
    }
    return { label, layout: this.layout, scale: this.scale, opacity: this.opacity, accent: this.accent, hidden: [...this.hidden], transforms };
  }

  private change(label: string, mutate: () => void) {
    this.history.push(this.snapshot(label));
    mutate();
    this.applyInterface();
    this.host.log(`Interface : ${label}`);
  }

  undo() {
    const s = this.history.pop();
    if (!s) return this.host.log('Interface : rien a annuler');
    this.layout = s.layout; this.scale = s.scale; this.opacity = s.opacity; this.accent = s.accent;
    this.hidden = new Set(s.hidden);
    for (const [k, t] of Object.entries(s.transforms)) {
      const w = this.host.wins.get(k);
      if (!w) continue;
      w.position.set(...t.p);
      w.quaternion.set(...t.q);
    }
    this.applyInterface(false);
    this.host.log(`Interface : annule "${s.label}"`);
  }

  private applyInterface(move = true) {
    if (move) this.layout === 'grid' ? this.toGrid() : this.toArc();
    for (const k of LAYOUT_KEYS) {
      const w = this.host.wins.get(k);
      if (!w) continue;
      w.scale.setScalar(this.scale);
      w.visible = !this.hidden.has(k);
      this.setOpacity(w, this.opacity);
    }
    const halo = this.host.halo();
    halo?.color.set(this.accent);
    halo?.emissive.set(this.accent);
    this.renderInterface();
  }

  private toArc() {
    for (const [k, t] of Object.entries(this.arcTransforms)) {
      const w = this.host.wins.get(k);
      if (!w) continue;
      w.position.set(...t.p);
      w.quaternion.set(...t.q);
    }
  }

  /** Grille : 3 colonnes x 2 lignes, panneaux face a l'utilisateur, a 1,9 m. */
  private toGrid() {
    const order = ['journal', 'dashboard', 'conversation', 'platform', 'agent-scribe', 'agent-eclaireur'];
    order.forEach((k, i) => {
      const w = this.host.wins.get(k);
      if (!w) return;
      const col = i % 3, row = Math.floor(i / 3);
      w.position.set((col - 1) * 0.78, row === 0 ? 1.72 : 1.02, -1.9);
      w.quaternion.identity();
    });
  }

  private setOpacity(root: Object3D, o: number) {
    root.traverse((c) => {
      const m = (c as Mesh).material as (MeshStandardMaterial & { opacity: number; transparent: boolean }) | undefined;
      if (!m || Array.isArray(m)) return;
      if (o < 1) { m.transparent = true; m.opacity = o; }
      else m.opacity = 1;
    });
  }

  private renderInterface() {
    this.text('iface-history', `Historique : ${this.history.length} changement${this.history.length > 1 ? 's' : ''}`);
    this.prop('lay-arc', { backgroundColor: this.layout === 'arc' ? NACRE.champagne : NACRE.perle });
    this.prop('lay-grid', { backgroundColor: this.layout === 'grid' ? NACRE.champagne : NACRE.perle });
  }

  // ---------- Performance ----------
  analyze() {
    this.analyzed = true;
    this.renderPerf();
    this.host.log('Performance : analyse lancee, 4 recommandations');
  }

  validate(i: number) {
    const r = this.recos[i];
    if (!r || r.state !== 'pending') return;
    r.state = 'validated';
    const detail = r.apply ? r.apply() : 'applique';
    this.host.log(`Performance : valide [${r.cat.toLowerCase()}] ${detail}`);
    this.renderPerf();
  }

  refuse(i: number) {
    const r = this.recos[i];
    if (!r || r.state !== 'pending') return;
    r.state = 'refused';
    this.host.log(`Performance : refuse [${r.cat.toLowerCase()}] (archive)`);
    this.renderPerf();
  }

  private renderPerf() {
    this.prop('perf-list', { display: this.analyzed ? 'flex' : 'none' });
    this.text('perf-status', this.analyzed ? `${this.recos.length} recommandations - rien sans validation` : 'Aucune analyse lancee');
    this.recos.forEach((r, i) => {
      if (r.state === 'validated') { this.text(`reco-yes-label-${i}`, 'Applique'); this.prop(`reco-yes-${i}`, { backgroundColor: NACRE.perle }); }
      if (r.state === 'refused') { this.prop(`reco-${i}`, { display: 'none' }); }
      if (r.state === 'already') { this.text(`reco-yes-label-${i}`, 'Fait'); }
    });
  }
}

export { Color };
