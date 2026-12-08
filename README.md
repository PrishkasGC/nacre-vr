# Nacre VR — poste multi-écran spatial (Meta Quest 3, WebXR)

App WebXR construite avec l'Immersive Web SDK **1.2.0** (Three.js + ECS, UI spatiale en UIKitML), en mode mixte (passthrough). Design NACRE (Voile, Trame, Mousse).

## En ligne (GitHub Pages)

Ouvrir dans le navigateur du Quest 3 : **https://prishkasgc.github.io/nacre-vr/**

Le site est un build statique (`npm run build` → `dist/`). La voix y est toujours **simulée** : pas de proxy, pas de clé xAI. Le workflow `.github/workflows/pages.yml` publie `dist/` à chaque push sur `main`. En local, `base` reste `/` ; le build de production utilise `base: '/nacre-vr/'`.

## Lancer
```bash
npm install
node server/voice-proxy.mjs &          # proxy voix ; sans XAI_API_KEY -> mode SIMULÉ
npx iwsdk dev up --ai-mode agent       # https://localhost:8081 (émulateur IWER en local)
node tools/capture.mjs                 # captures PNG -> captures/
```
Lien pour le Quest (gratuit, temporaire) : `tools/cloudflared tunnel --url https://localhost:8081 --no-tls-verify`,
puis ouvrir l'URL `*.trycloudflare.com` dans le navigateur du casque et appuyer sur « Enter XR ».

## Contenu
- `public/scenes/main.iwsdk.scene.json` : l'arc de 6 panneaux, l'orbe, le dock, la trame au sol.
- `public/ui/*.uikitml` : les panneaux, générés par `tools/gen_ui.py` (c'est la source à modifier).
- `src/workstation.ts` : déplacer (poignée), redimensionner (− +), fermer (×), rouvrir (dock), orchestration par l'orbe.
- `src/voice/` : `simulated-voice.ts` (par défaut), `grok-realtime.ts` (Grok Voice Agent API, wss://api.x.ai/v1/realtime).
- `server/voice-proxy.mjs` : lit `XAI_API_KEY` **dans l'environnement** et renvoie un jeton éphémère (300 s). Aucune clé dans le code client.
- `design/design-tokens.json|css` : palette et typographies NACRE.

## Sécurité et coûts
Aucun secret dans le dépôt. Avec une clé xAI, chaque session vocale est facturée par xAI. `?voice=sim` force le mode simulé.

## Inspirations albie-vr et panneau Admin
- Notes (memoire) dans le Journal, delegation de tache a un agent, confirmation avant publication (carte peche dans Nouvelle plateforme).
- Panneau **Admin** (bouton Admin du dock) avec 3 onglets, donnees simulees :
  - **Banquier** : couts fictifs (jour, mois, session voix, par agent), budget mensuel reglable, seuils 50/80/100 % avec alerte dans le journal et sur le halo de l'orbe.
  - **Interface** : disposition arc/grille, taille, opacite, accent NACRE, retirer/ajouter Eclaireur, bouton Annuler (historique).
  - **Performance** : bouton Analyser, 4 recommandations (performance, couts, securite, confidentialite), Valider / Refuser. Rien n'est applique sans validation.
- Captures : `captures/06_admin_banquier.png`, `07_admin_performance_recos.png`, `08_admin_interface.png`.
