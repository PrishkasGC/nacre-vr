#!/usr/bin/env python3
"""Genere les fichiers UIKitML NACRE de public/ui/ (source unique des styles).
Usage : python3 tools/gen_ui.py"""
from pathlib import Path
import re

def rgba(text):
    """uikit v1 : pas de *-opacity, on fusionne en rgba()."""
    def conv(prop):
        def f(m):
            h=m.group(1); a=float(m.group(2))
            r,g,b=int(h[0:2],16),int(h[2:4],16),int(h[4:6],16)
            return f"{prop}-color: rgba({r}, {g}, {b}, {a})"
        return f
    for prop in ("background","border"):
        text=re.sub(prop+r"-color: #([0-9A-Fa-f]{6});\s*"+prop+r"-opacity: ([0-9.]+)", conv(prop), text)
    text=re.sub(r"\.ctrl:hover \{ background-opacity: 0\.3; \}", ".ctrl:hover { background-color: rgba(242, 228, 212, 0.3); }", text)
    text=text.replace("background-color: #E7A894; background-opacity: 0.9;","background-color: rgba(231, 168, 148, 0.9);")
    return text

OUT = Path(__file__).resolve().parent.parent / "public" / "ui"

C = dict(encre="#0C1224", marine="#3D6E8C", champagne="#E8C981", peche="#E7A894",
         lilas="#C4B0DC", sarcelle="#7BA3A0", sable="#F4EFE6", perle="#F2E4D4",
         voile="#121A33", filet="#FFECD6")

STYLE = f"""<style>
  @font-face {{ font-family: 'Syne'; src: url('./fonts/Syne-Bold.ttf'); font-weight: 700; }}
  @font-face {{ font-family: 'Syne'; src: url('./fonts/Syne-ExtraBold.ttf'); font-weight: 800; }}
  @font-face {{ font-family: 'Geist'; src: url('./fonts/Geist-Regular.ttf'); font-weight: 400; }}
  @font-face {{ font-family: 'Geist'; src: url('./fonts/Geist-SemiBold.ttf'); font-weight: 600; }}
  @font-face {{ font-family: 'Serif'; src: url('./fonts/InstrumentSerif-Italic.ttf'); font-weight: 400; }}

  .voile {{
    flex-direction: column; padding: 22px; gap: 14px;
    background-color: {C['voile']}; background-opacity: 0.82;
    border-radius: 28px; border-width: 1.5px; border-color: {C['filet']}; border-opacity: 0.28;
  }}
  .head {{ flex-direction: row; align-items: center; justify-content: space-between; gap: 12px; }}
  .titles {{ flex-direction: column; gap: 4px; flex-shrink: 1; }}
  .eyebrow {{ font-family: 'Geist'; font-weight: 600; font-size: 11px; letter-spacing: 2.2px; color: {C['champagne']}; opacity: 0.85; }}
  .title {{ font-family: 'Syne'; font-weight: 800; font-size: 30px; letter-spacing: -1.2px; color: #FFF9F0; }}
  .lead {{ font-family: 'Serif'; font-size: 19px; color: {C['sable']}; opacity: 0.88; }}
  .body {{ font-family: 'Geist'; font-weight: 400; font-size: 15px; line-height: 21px; color: {C['sable']}; }}
  .muted {{ font-family: 'Geist'; font-weight: 400; font-size: 12px; color: {C['sable']}; opacity: 0.6; }}
  .k {{ font-family: 'Geist'; font-weight: 600; font-size: 10px; letter-spacing: 1.8px; color: {C['champagne']}; opacity: 0.75; }}
  .ctrls {{ flex-direction: row; gap: 6px; }}
  .ctrl {{
    width: 34px; height: 34px; border-radius: 17px; align-items: center; justify-content: center;
    background-color: {C['perle']}; background-opacity: 0.14; border-width: 1px; border-color: {C['filet']}; border-opacity: 0.3;
    color: {C['sable']}; cursor: pointer;
  }}
  .ctrl:hover {{ background-opacity: 0.3; }}
  .close:hover {{ background-color: {C['peche']}; background-opacity: 0.9; color: {C['encre']}; }}
  .card {{
    flex-direction: column; gap: 6px; padding: 14px; border-radius: 20px;
    background-color: {C['perle']}; background-opacity: 0.08; border-width: 1px; border-color: {C['filet']}; border-opacity: 0.18;
  }}
  .row {{ flex-direction: row; gap: 10px; align-items: center; }}
  .pill {{ padding-left: 11px; padding-right: 11px; padding-top: 5px; padding-bottom: 5px; border-radius: 999px;
          font-family: 'Geist'; font-weight: 600; font-size: 11px; color: {C['encre']}; background-color: {C['perle']}; }}
  .dot {{ width: 10px; height: 10px; border-radius: 5px; }}
  .rule {{ height: 1px; background-color: {C['filet']}; background-opacity: 0.18; }}
</style>
"""

def head(prefix, eyebrow, title, lead=None, title_id=None, eyebrow_id=None):
    tid = f' id="{title_id}"' if title_id else ''
    eid = f' id="{eyebrow_id}"' if eyebrow_id else ''
    lead_html = f'\n      <div class="lead">{lead}</div>' if lead else ''
    return f"""  <div class="head">
    <div class="titles">
      <div class="eyebrow"{eid}>{eyebrow}</div>
      <div class="title"{tid}>{title}</div>{lead_html}
    </div>
    <div class="ctrls">
      <div class="ctrl" id="btn-shrink"><Minus width="16" height="16" /></div>
      <div class="ctrl" id="btn-grow"><Plus width="16" height="16" /></div>
      <div class="ctrl close" id="btn-close"><X width="16" height="16" /></div>
    </div>
  </div>
"""

def write(name, width, inner):
    (OUT / name).write_text(rgba(STYLE + f'<div class="voile" style="width: {width}px">\n{inner}</div>\n'), encoding="utf-8")

def bubble(who, text, color, right=False, bid='b'):
    align = "flex-end" if right else "flex-start"
    return f"""    <div style="flex-direction: column; align-items: {align}; gap: 4px">
      <div class="k">{who}</div>
      <div class="card" style="max-width: 430px; background-color: {color}; background-opacity: {0.9 if right else 0.10}">
        <div class="body" id="{bid}" style="color: {C['encre'] if right else C['sable']}">{text}</div>
      </div>
    </div>
"""

# 1. Fil de conversation (centre)
write("conversation.uikitml", 560,
  head("conv", "FIL DE CONVERSATION", "Nacre", "La voix orchestre le poste.")
  + f"""  <div class="rule" />
  <div id="conv-thread" style="flex-direction: column; gap: 12px">
{bubble('PRISHKAS', 'Assemble une plateforme de veille avec Scribe et Eclaireur.', C['champagne'], True, 'conv-user')}{bubble('NACRE', "D'accord. J'ouvre le panneau Nouvelle plateforme et je relie les deux agents.", C['perle'], False, 'conv-ai')}  </div>
  <div class="card" style="flex-direction: row; align-items: center; gap: 12px">
    <div id="conv-state-dot" class="dot" style="background-color: {C['sarcelle']}" />
    <div style="flex-direction: column; gap: 2px; flex-grow: 1">
      <div class="k" id="conv-state">VOIX SIMULEE - PRETE</div>
      <div class="body" id="conv-live" style="opacity: 0.8">Touchez l'orbe nacre pour parler.</div>
    </div>
    <div class="ctrl" id="btn-mic" style="width: 44px; height: 44px; border-radius: 22px; background-color: {C['champagne']}; background-opacity: 0.95; color: {C['encre']}"><Mic width="20" height="20" /></div>
  </div>
""")

# 2. Tableau de bord
def stat(k, v, color):
    return f"""    <div class="card" style="flex-grow: 1; flex-basis: 0; background-color: {color}; background-opacity: 0.9">
      <div class="k" style="color: {C['encre']}; opacity: 0.7">{k}</div>
      <div class="title" style="color: {C['encre']}; font-size: 34px">{v}</div>
    </div>
"""
def bar(label, pct, color):
    return f"""    <div style="flex-direction: column; gap: 5px">
      <div class="row" style="justify-content: space-between"><div class="body">{label}</div><div class="muted">{pct} %</div></div>
      <div style="height: 8px; border-radius: 4px; background-color: {C['perle']}; background-opacity: 0.12">
        <div style="width: {pct}%; height: 8px; border-radius: 4px; background-color: {color}" />
      </div>
    </div>
"""
write("dashboard.uikitml", 420,
  head("dash", "TABLEAU DE BORD", "Pilotage")
  + f"""  <div class="row">
{stat('AGENTS', '2', C['lilas'])}{stat('PLATEFORMES', '1', C['champagne'])}  </div>
  <div class="row">
{stat('OUTILS', '6', C['sarcelle'])}{stat('TOURS VOIX', '14', C['peche'])}  </div>
  <div class="card" style="gap: 12px">
    <div class="k">CHARGE DES AGENTS</div>
{bar('Scribe', 62, C['lilas'])}{bar('Eclaireur', 38, C['sarcelle'])}  </div>
""")

# 3. Agent (instancie deux fois, textes remplis au runtime)
write("agent.uikitml", 380,
  head("agent", "AGENT", "Scribe", title_id="agent-name", eyebrow_id="agent-kind")
  + f"""  <div class="lead" id="agent-role">Redige les syntheses.</div>
  <div class="card">
    <div class="k">ETAT</div>
    <div class="row"><div class="dot" id="agent-dot" style="background-color: {C['sarcelle']}" /><div class="body" id="agent-status">Pret, en attente</div></div>
  </div>
  <div class="row" id="agent-tools" style="flex-wrap: wrap; gap: 6px">
    <div class="pill" id="agent-tool-1">web.search</div>
    <div class="pill" id="agent-tool-2" style="background-color: {C['lilas']}">notes.write</div>
    <div class="pill" id="agent-tool-3" style="background-color: {C['champagne']}">resume</div>
  </div>
""")

# 4. Nouvelle plateforme
def slot(name, role, color):
    return f"""    <div class="card" style="flex-direction: row; align-items: center; gap: 12px">
      <div style="width: 34px; height: 34px; border-radius: 17px; background-color: {color}" />
      <div style="flex-direction: column; gap: 2px; flex-grow: 1"><div class="body" style="font-weight: 600">{name}</div><div class="muted">{role}</div></div>
      <div class="pill">relie</div>
    </div>
"""
write("platform.uikitml", 420,
  head("plat", "NOUVELLE PLATEFORME", "Veille", "Assembler des agents.")
  + f"""  <div style="flex-direction: column; gap: 8px">
{slot('Scribe', 'synthese - sortie', C['lilas'])}{slot('Eclaireur', 'recherche - entree', C['sarcelle'])}  </div>
  <div class="card" style="flex-direction: row; align-items: center; gap: 10px; border-color: rgba(232, 201, 129, 0.55)">
    <Plus width="18" height="18" color="{C['champagne']}" />
    <div class="body" style="color: {C['champagne']}">Glisser un agent ici</div>
  </div>
  <div class="row" style="justify-content: flex-end; gap: 8px">
    <div class="ctrl" id="btn-assemble" style="width: 150px; border-radius: 17px; background-color: {C['champagne']}; background-opacity: 0.95">
      <div class="body" id="btn-assemble-label" style="color: {C['encre']}; font-weight: 600">Assembler</div>
    </div>
  </div>
  <div class="card" id="confirm-card" style="display: none; background-color: {C['peche']}; background-opacity: 0.92; gap: 10px">
    <div class="k" style="color: {C['encre']}">CONFIRMATION REQUISE</div>
    <div class="body" id="confirm-text" style="color: {C['encre']}">Publier la plateforme ?</div>
    <div class="row" style="justify-content: flex-end; gap: 8px">
      <div class="ctrl" id="btn-confirm-no" style="width: 110px; border-radius: 17px"><div class="body">Annuler</div></div>
      <div class="ctrl" id="btn-confirm-yes" style="width: 130px; border-radius: 17px; background-color: {C['encre']}; background-opacity: 0.9"><div class="body" style="color: {C['sable']}; font-weight: 600">Confirmer</div></div>
    </div>
  </div>
""")

# 5. Journal
def log(t, msg, color, i=0):
    return f"""    <div class="row" style="align-items: flex-start"><div class="dot" style="margin-top: 5px; background-color: {color}" /><div style="flex-direction: column; gap: 3px; flex-shrink: 1"><div class="muted" id="log-t-{i}">{t}</div><div class="body" id="log-m-{i}" style="font-size: 13px; line-height: 18px">{msg}</div></div></div>
"""
write("journal.uikitml", 380,
  head("log", "JOURNAL", "Trame")
  + f"""  <div id="log-list" style="flex-direction: column; gap: 14px">
{log('11:02', 'Session vocale simulee ouverte', C['champagne'],0)}{log('11:03', 'Scribe : outil notes.write appele (simule)', C['lilas'],1)}{log('11:03', 'Eclaireur : web.search (simule)', C['sarcelle'],2)}{log('11:04', 'Plateforme Veille : 2 agents relies', C['peche'],3)}  </div>
  <div class="rule" />
  <div class="card" style="gap: 8px">
    <div class="row" style="justify-content: space-between"><div class="k">NOTES - MEMOIRE</div><div class="pill" id="notes-count" style="background-color: {C['lilas']}">2</div></div>
    <div class="row"><div class="dot" style="background-color: {C['lilas']}" /><div class="body" id="note-0" style="font-size: 13px">Plateforme Veille : Eclaireur en entree, Scribe en sortie</div></div>
    <div class="row"><div class="dot" style="background-color: {C['champagne']}" /><div class="body" id="note-1" style="font-size: 13px">Revoir le ton des syntheses</div></div>
    <div class="row"><div class="dot" style="background-color: {C['sarcelle']}" /><div class="body" id="note-2" style="font-size: 13px; opacity: 0.45">-</div></div>
  </div>
  <div class="muted" id="log-foot">Aucun appel reseau payant - mode simule</div>
""")


# 7. Panneau Admin : Banquier, Interface, Performance
def tab(i, label):
    return f'    <div class="pill" id="tab-{i}" style="background-color: {C["perle"]}">{label}</div>\n'
def cost_row(i, label, val, pct, color):
    return f"""      <div style="flex-direction: column; gap: 4px">
        <div class="row" style="justify-content: space-between"><div class="body" style="font-size: 13px">{label}</div><div class="muted" id="cost-{i}">{val}</div></div>
        <div style="height: 7px; border-radius: 4px; background-color: {C['perle']}; background-opacity: 0.12"><div id="cost-bar-{i}" style="width: {pct}%; height: 7px; border-radius: 4px; background-color: {color}" /></div>
      </div>
"""
def chip(id_, label, color):
    return f'      <div class="pill" id="{id_}" style="background-color: {color}">{label}</div>\n'
def reco(i, cat, color, text, impact):
    return f"""    <div class="card" id="reco-{i}" style="gap: 8px">
      <div class="row" style="justify-content: space-between"><div class="pill" style="background-color: {color}">{cat}</div><div class="muted" id="reco-impact-{i}">{impact}</div></div>
      <div class="body" id="reco-text-{i}" style="font-size: 13px; line-height: 18px">{text}</div>
      <div class="row" style="justify-content: flex-end; gap: 6px">
        <div class="ctrl" id="reco-no-{i}" style="width: 90px; height: 30px; border-radius: 15px"><div class="body" style="font-size: 12px">Refuser</div></div>
        <div class="ctrl" id="reco-yes-{i}" style="width: 90px; height: 30px; border-radius: 15px; background-color: {C['sarcelle']}; background-opacity: 0.95"><div class="body" id="reco-yes-label-{i}" style="font-size: 12px; color: {C['encre']}; font-weight: 600">Valider</div></div>
      </div>
    </div>
"""
write("admin.uikitml", 560,
  head("admin", "ADMINISTRATION", "Admin", "Banquier, Interface, Performance.")
  + f"""  <div class="row" style="gap: 6px">
{tab('banquier','Banquier')}{tab('interface','Interface')}{tab('performance','Performance')}  </div>
  <div id="sec-banquier" style="flex-direction: column; gap: 10px">
    <div class="row" style="gap: 10px">
      <div class="card" style="flex-grow: 1; flex-basis: 0; background-color: {C['champagne']}; background-opacity: 0.9"><div class="k" style="color: {C['encre']}">AUJOURD HUI</div><div class="title" id="cost-day" style="color: {C['encre']}; font-size: 28px">1,84 EUR</div></div>
      <div class="card" style="flex-grow: 1; flex-basis: 0; background-color: {C['lilas']}; background-opacity: 0.9"><div class="k" style="color: {C['encre']}">CE MOIS</div><div class="title" id="cost-month" style="color: {C['encre']}; font-size: 28px">21,30 EUR</div></div>
      <div class="card" style="flex-grow: 1; flex-basis: 0"><div class="k">SESSION VOIX</div><div class="title" id="cost-session" style="font-size: 28px">0,12 EUR</div></div>
    </div>
    <div class="card" style="gap: 10px">
      <div class="row" style="justify-content: space-between"><div class="k">COUT PAR AGENT</div><div class="pill" style="background-color: {C['peche']}">DONNEES FICTIVES</div></div>
{cost_row(0,'Scribe','0,62 EUR',62,C['lilas'])}{cost_row(1,'Eclaireur','0,41 EUR',41,C['sarcelle'])}{cost_row(2,'Voix Grok (simulee)','0,12 EUR',12,C['champagne'])}    </div>
    <div class="card" style="gap: 10px">
      <div class="row" style="justify-content: space-between"><div class="k">BUDGET MENSUEL</div><div class="body" id="budget-value">25,00 EUR</div></div>
      <div class="row" style="justify-content: space-between"><div class="muted" id="budget-used">Consomme : 85 %</div>
        <div class="row" style="gap: 6px">{chip('budget-minus','- 5 EUR',C['perle'])}{chip('budget-plus','+ 5 EUR',C['perle'])}</div></div>
      <div class="row" style="justify-content: space-between"><div class="k">SEUILS D ALERTE</div>
        <div class="row" style="gap: 6px"><div class="pill" id="thr-0" style="background-color: {C['sarcelle']}">50 %</div><div class="pill" id="thr-1" style="background-color: {C['champagne']}">80 %</div><div class="pill" id="thr-2" style="background-color: {C['peche']}">100 %</div></div></div>
      <div class="body" id="budget-alert" style="font-size: 13px; color: {C['champagne']}">Seuil 80 % franchi (donnees fictives)</div>
    </div>
  </div>
  <div id="sec-interface" style="display: none; flex-direction: column; gap: 10px">
    <div class="card" style="gap: 8px"><div class="k">DISPOSITION</div><div class="row" style="gap: 6px">{chip('lay-arc','Arc',C['champagne'])}{chip('lay-grid','Grille',C['perle'])}</div></div>
    <div class="row" style="gap: 10px">
      <div class="card" style="flex-grow: 1; flex-basis: 0; gap: 8px"><div class="k">TAILLE</div><div class="row" style="gap: 6px">{chip('size-minus','- ',C['perle'])}{chip('size-plus','+ ',C['perle'])}</div></div>
      <div class="card" style="flex-grow: 1; flex-basis: 0; gap: 8px"><div class="k">OPACITE</div><div class="row" style="gap: 6px">{chip('op-minus','- ',C['perle'])}{chip('op-plus','+ ',C['perle'])}</div></div>
    </div>
    <div class="card" style="gap: 8px"><div class="k">ACCENT (PALETTE NACRE)</div><div class="row" style="gap: 8px">
      <div class="ctrl" id="accent-champagne" style="background-color: {C['champagne']}; background-opacity: 1" />
      <div class="ctrl" id="accent-peche" style="background-color: {C['peche']}; background-opacity: 1" />
      <div class="ctrl" id="accent-lilas" style="background-color: {C['lilas']}; background-opacity: 1" />
      <div class="ctrl" id="accent-sarcelle" style="background-color: {C['sarcelle']}; background-opacity: 1" />
      <div class="ctrl" id="accent-marine" style="background-color: {C['marine']}; background-opacity: 1" />
    </div></div>
    <div class="card" style="gap: 8px"><div class="k">PANNEAUX</div><div class="row" style="gap: 6px">{chip('panel-remove','Retirer Eclaireur',C['peche'])}{chip('panel-add','Ajouter Eclaireur',C['sarcelle'])}</div></div>
    <div class="row" style="justify-content: space-between"><div class="muted" id="iface-history">Historique : 0 changement</div>{chip('iface-undo','Annuler',C['perle'])}</div>
  </div>
  <div id="sec-performance" style="display: none; flex-direction: column; gap: 10px">
    <div class="row" style="justify-content: space-between"><div class="muted" id="perf-status">Aucune analyse lancee</div>{chip('perf-analyze','Analyser',C['champagne'])}</div>
    <div id="perf-list" style="display: none; flex-direction: column; gap: 8px">
{reco(0,'PERFORMANCE',C['sarcelle'],'Reduire la frequence de rendu des panneaux inactifs (30 -> 10 i/s).','impact moyen')}{reco(1,'COUTS',C['champagne'],'Basculer Eclaireur sur un modele moins cher pour la veille.','-30 % cout agent')}{reco(2,'SECURITE',C['lilas'],'Raccourcir la duree du jeton ephemere voix (300 s -> 120 s).','fenetre reduite')}{reco(3,'CONFIDENTIALITE',C['peche'],'Retirer la telemetrie @meta-quest/metavr.','deja retire')}    </div>
  </div>
""")

# 6. Dock sous l'orbe : rouvrir les panneaux fermes
def dock_btn(i, label):
    return f'    <div class="pill" id="dock-{i}" style="background-color: {C["perle"]}">{label}</div>\n'
(OUT / "dock.uikitml").write_text(rgba(STYLE + f"""<div class="voile" style="flex-direction: row; padding: 10px; gap: 6px; border-radius: 999px; align-items: center">
  <div class="k" id="dock-state" style="margin-left: 8px; margin-right: 6px">ORBE</div>
{dock_btn('conversation','Fil')}{dock_btn('dashboard','Bord')}{dock_btn('platform','Plateforme')}{dock_btn('journal','Journal')}{dock_btn('agents','Agents')}{dock_btn('notes','Notes')}{dock_btn('admin','Admin')}</div>
"""), encoding="utf-8")
print("UIKitML ecrit dans", OUT)
