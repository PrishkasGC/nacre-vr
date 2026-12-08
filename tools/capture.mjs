// Captures du poste NACRE via Chromium headless (Playwright) + emulateur IWER.
// Usage : node tools/capture.mjs [url]   (serveur de dev lance)
import { chromium } from 'playwright';
const url = process.argv[2] || 'https://localhost:8081/';
const out = new URL('../captures/', import.meta.url).pathname;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, ignoreHTTPSErrors: true });
const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
await page.goto(url, { waitUntil: 'load' });
await page.waitForFunction(() => window.nacre, null, { timeout: 60000 });
await wait(6000);
const shot = async (name) => { await page.screenshot({ path: out + name }); console.log('ok', name); };
await shot('01_poste_vue_ensemble.png');
// Tour vocal simule n.1 (ouvre tableau de bord + journal)
await page.evaluate(() => { window.nacre.toggleVoice(); });
await wait(1600);
await shot('02_orbe_ecoute_voix_simulee.png');
await page.waitForFunction(() => window.nacre.state() === 'idle', null, { timeout: 30000, polling: 30 });
// Tour 2 : assembler la plateforme
await page.evaluate(() => { window.nacre.toggleVoice(); });
await page.waitForFunction(() => window.nacre.state() === 'speaking', null, { timeout: 30000, polling: 30 });
await wait(1500);
await shot('03_orchestration_plateforme.png');
await page.waitForFunction(() => window.nacre.state() === 'idle', null, { timeout: 30000, polling: 30 });
// Tour 3 : agrandir la conversation + fermer le journal
await page.evaluate(() => { window.nacre.toggleVoice(); });
await page.waitForFunction(() => window.nacre.state() === 'idle', null, { timeout: 30000, polling: 30 });
await wait(800);
await shot('04_fenetres_redimensionnee_fermee.png');
await page.evaluate(() => { window.nacre.open('journal'); window.nacre.resize('conversation', 1 / 1.15); });
// Session XR emulee (Quest 3, IWER) : passthrough simule
try {
  await page.evaluate(() => { window.nacre.enterXR(); });
  await wait(7000);
  // Masque l'interface de l'emulateur (barre d'outils, panneaux manettes) sans toucher au canvas XR.
  const hidden = await page.evaluate(() => {
    let n = 0;
    const hide = (root) => {
      for (const e of root.querySelectorAll('*')) {
        if (e.shadowRoot) hide(e.shadowRoot);
        if (e.tagName === 'CANVAS') continue;
        const hasCanvas = e.querySelector('canvas') || (e.shadowRoot && e.shadowRoot.querySelector('canvas'));
        if (hasCanvas) continue;
        const cs = getComputedStyle(e);
        const r = e.getBoundingClientRect();
        if (cs.position === 'fixed' && r.width > 0 && r.height > 0 && e.parentElement && e.parentElement !== document.body) {
          e.style.setProperty('display', 'none', 'important'); n++;
        }
      }
    };
    hide(document);
    return n;
  });
  console.log('calques emulateur masques :', hidden);
  await wait(1000);
  await shot('05_casque_quest3_emule_xr.png');
} catch (e) {
  console.log('XR emule indisponible :', String(e).slice(0, 200));
}
// Retour a la vue navigateur (hors XR) pour les captures Admin
await page.evaluate(() => { window.nacre.exitXR(); });
await wait(4000);
// Admin : Banquier puis Performance
await page.evaluate(() => { window.nacre.adminTab('banquier'); });
await wait(2500);
await shot('06_admin_banquier.png');
await page.evaluate(() => { window.nacre.adminTab('performance'); window.nacre.analyze(); });
await wait(2500);
await shot('07_admin_performance_recos.png');
await page.evaluate(() => { window.nacre.adminTab('interface'); });
await wait(1500);
await shot('08_admin_interface.png');
await browser.close();
const errs = logs.filter((l) => l.startsWith('error'));
console.log('erreurs console :', errs.length, errs.slice(0, 5).join('\n'));
