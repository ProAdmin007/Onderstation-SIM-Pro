// Duurtest: speelt elke modus uren speltijd met storingen aan, opent tussendoor alle vensters, doet willekeurige bedieningen
// en controleert na elke stap of er paginafouten of onmogelijke waarden (NaN, negatief, buiten bereik) zijn.
// Gebruik: node tests/soak.mjs                 (alle modi, 4 uur speltijd)
//          node tests/soak.mjs free 12         (alleen modi met 'free' in de naam, 12 uur)
//          SOAK_SEED=123 node tests/soak.mjs   (vaste seed; standaard willekeurig, de seed staat in de uitvoer)
import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pageUrl = pathToFileURL(path.join(root, 'index.html')).href;
const chrome = process.env.CHROME_PATH || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => existsSync(p));
const only = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2] : null, hours = +(process.argv[3] || 4);
const seed0 = +(process.env.SOAK_SEED || Math.floor(Math.random() * 1e6));
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function open(browser, query, seed) {
  const page = await browser.newPage();
  await page.evaluateOnNewDocument(seed => { let a = seed >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }, seed);
  const errors = [];
  page.on('pageerror', e => errors.push((e.stack || e.message).split('\n').slice(0, 4).join(' ← ')));
  page.on('console', m => { if (m.type() === 'error' && !/AudioContext|favicon|net::ERR/.test(m.text())) errors.push(m.text()); });
  page.on('dialog', d => d.dismiss());
  await page.goto(pageUrl + query + '&lite', { waitUntil: 'load', timeout: 180000 });
  for (let i = 0; i < 120 && !(await page.evaluate(() => !!window.OS)); i++) await sleep(500);
  return { page, errors };
}

// in de pagina: één blok van 'min' speelminuten, daarna vensters openen en invarianten controleren
async function chunk(min, k) {
  const O = window.OS, S = O.SIM, bad = [], R = Math.random;
  const pick = a => a[Math.floor(R() * a.length)];
  const step = m => { const p = S.paused; S.paused = false; for (let i = 0; i < m * 4 && !O.GAME.ended; i++) O.simStep(0.25 * 60 / S.speed); S.paused = p; };
  const tryIt = (name, f) => { try { f(); } catch (e) { bad.push(`${name}: ${(e.stack || e.message).split('\n').slice(0, 3).join(' ← ')}`); } };
  O.closeHandover?.();
  // willekeurige acties, zoals een (onhandige) speler
  tryIt('bedienen', () => { const sw = Object.values(O.D).filter(d => ['cb', 'ds', 'lbs', 'lvs'].includes(d.type)); for (let i = 0; i < 2; i++) { const d = pick(sw); if (R() < 0.5) O.operate(d.id, d.state ? 0 : 1, { local: false }); } });
  tryIt('storingen', () => { const r = R(); if (r < 0.15) O.nulFault(); else if (r < 0.3) O.lvFault(); else if (r < 0.4) O.rtuFail(); else if (r < 0.5) O.randomEvent(); });
  tryIt('markering', () => { const d = pick(Object.values(O.D).filter(d => d.bay)); O.setMark(d.id, R() < 0.5 ? pick(['werk', 'aarde', 'nietsch']) : null); });
  tryIt('LS-monteur', () => { const s = pick(O.RING.stations); if (R() < 0.3) O.meterDispatch(s.id); });
  step(min);
  // alle vensters en schermen een keer renderen
  const ui = [
    ['tabs', () => { for (const t of ['10', '20', 'R', 'M', 'K', 'L', 'P']) { O.setTab(t); O.updateSLD(); } O.renderCables(); O.renderProg?.(); O.renderLSTab?.(); }],
    ['topo', () => { O.setTopo(true); O.updateSLD(); O.setTopo(false); }],
    ['storingen', () => { O.renderFaults(); O.activeFaults(); }],
    ['begeleiding', () => O.coachCards()],
    ['LS', () => { O.openLS(pick(O.RING.stations).id); O.closeLS(); }],
    ['uitleg', () => { O.openExpl(pick(O.EXPL_ORDER)); O.closeExpl(); }],
    ['trend', () => { const ks = Object.keys(O.trendDefs()); O.openTrend(pick(ks)); O.TREND.range = pick([1, 4, 12, 24]); O.openTrend(O.TREND.key); O.closeTrend(); }],
    ['tablet', () => { O.openTablet(); const c = pick(O.CABLES); O.TAB.sel = c; O.refreshInfo(); O.drawTablet(); O.closeTablet(); }],
    ['veldpaneel', () => { const ids = Object.keys(O.D); O.selectDevice(pick(ids)); O.selectDevice(pick(ids)); O.selectDevice(null); }],
    ['flex', () => { O.openFlex(); O.closeFlex(); }],
    ['onderhoud', () => { O.openAssets?.(); O.closeAssets?.(); }],
    ['instellingen', () => { O.openSettings(); O.closeSettings(); }],
    ['toetsen', () => { O.openKeys(); O.closeKeys(); }],
    ['beveiliging', () => { O.openProt(); O.closeProt(); }],
    ['schrijver', () => { O.openRec(); O.closeRec(); }],
    ['weer', () => { O.openWT(); O.closeWT(); }],
    ['meters', () => { O.LVG.forEach(g => { O.meters(g).forEach(m => O.meterU(g, m)); }); }],
    ['back-up', () => { const b = O.backupData(); JSON.stringify(b); }]];
  ui.forEach(([n, f]) => tryIt(n, f));
  // invarianten
  const fin = (v, n, lo = -Infinity, hi = Infinity) => { if (v == null) return; if (!Number.isFinite(v) || v < lo || v > hi) bad.push(`${n} = ${v}`); };
  fin(O.GAME.score, 'score'); fin(S.off, 'klanten uit', 0); fin(S.cml, 'CML', 0);
  for (const b in O.FLOW.U) fin(O.FLOW.U[b], 'U ' + b, 0, 30);
  for (const L in O.FLOW.lineP || {}) fin(O.FLOW.lineP[L], 'lijn ' + L);
  for (const id in O.D) { const d = O.D[id]; if (['cb', 'ds', 'es', 'lbs', 'lvs'].includes(d.type) && d.state !== 0 && d.state !== 1) bad.push(`${id}.state = ${d.state}`); if (d.oil != null) fin(d.oil, id + '.oil', -30, 250); if (d.I != null) fin(d.I, id + '.I', -1, 1e5); }
  O.LVG.forEach(g => { fin(g.U, g.id + '.U', 0, 400); fin(g.Pc, g.id + '.Pc'); });
  O.RING.secs.forEach(s => { fin(s.temp, s.id + '.temp', -30, 300); fin(s.I, s.id + '.I', 0, 1e4); });
  O.RING.stations.forEach(s => { fin(s.P, s.id + '.P'); });
  O.FEEDERS.forEach(f => { fin(f.temp, f.id + '.temp', -30, 300); fin(f.P, f.id + '.P'); });
  const n = O.TREND.t.length; for (const key in O.TREND.s) if (O.TREND.s[key].length !== n) { bad.push(`trend ${key}: ${O.TREND.s[key].length} ≠ ${n}`); break; }
  if (document.querySelector('#modal:not(.hidden), .modal-stuck')) bad.push('venster blijft open');
  return { t: S.t, ended: O.GAME.ended, score: Math.round(O.GAME.score), off: S.off, bad: [...new Set(bad)] };
}

const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', protocolTimeout: 900000, args: ['--no-sandbox', '--mute-audio', '--disable-gpu'] });
const probe = await open(browser, '?autostart', 1);
const modes = (await probe.page.evaluate(() => Object.keys(OS.MODES))).filter(m => !only || m.includes(only));
await probe.page.close();
console.log(`Duurtest: ${modes.length} modi × ${hours} uur speltijd, seed ${seed0}`);
let fails = 0;
for (const [i, m] of modes.entries()) {
  const seed = seed0 + i * 7919, t0 = Date.now();
  const { page, errors } = await open(browser, `?play=${m}`, seed);
  const probs = new Set(); let last = null;
  try {
    for (let k = 0; k < hours * 6; k++) { last = await page.evaluate(chunk, 10, k); last.bad.forEach(b => probs.add(b)); if (last.ended) break; }
    // opslaan en hervatten (alleen in de diensten)
    if (['free', 'day', 'eve'].includes(m) && !last.ended) {
      const ok = await page.evaluate(() => OS.saveGame(true, '3'));
      if (ok) { const r = await open(browser, '?resume=3', seed + 1); for (let k = 0; k < 3; k++) { const x = await r.page.evaluate(chunk, 10, k); x.bad.forEach(b => probs.add('na hervatten: ' + b)); } r.errors.forEach(e => errors.push('na hervatten: ' + e)); await r.page.evaluate(() => localStorage.removeItem('osz-save-3')); await r.page.close(); }
      else probs.add('opslaan lukte niet');
    }
  } catch (e) { probs.add('test brak af: ' + e.message.split('\n')[0]); }
  const all = [...errors, ...probs];
  if (all.length) fails++;
  console.log(`${all.length ? '✗' : '✓'} ${m} (seed ${seed}) – tot ${last ? Math.floor(last.t / 60) % 24 + ':' + String(Math.floor(last.t % 60)).padStart(2, '0') : '?'}${last?.ended ? ', afgelopen' : ''}, score ${last?.score}, ${Math.round((Date.now() - t0) / 1000)} s`);
  [...new Set(all)].slice(0, 12).forEach(e => console.log('    ' + e.slice(0, 400)));
  await page.close();
}
await browser.close();
console.log(fails ? `\n${fails} modi met problemen` : '\nGeen problemen gevonden');
process.exit(fails ? 1 : 0);
