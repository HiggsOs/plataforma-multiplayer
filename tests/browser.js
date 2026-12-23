// Conexión directa (WebRTC) entre dos navegadores reales: necesita Chromium (no corre en `npm test`).
//   npm run test:browser            (usa CHROME=/ruta/al/navegador, o el Chromium de Playwright si está instalado)
// Abre 3 pestañas contra el servidor: A crea sala, B entra (directo) y C entra sin WebRTC (por servidor).
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { server, wss } from '../server.js';
import { testDuels } from './duels-browser.js';
import { testCombat } from './combat-browser.js';
import { testSentries } from './sentries-browser.js';
import { testExploration } from './exploration-browser.js';

const pw = path.join(homedir(), '.cache/ms-playwright');
const chrome = process.env.CHROME ?? (existsSync(path.join(pw, 'chrome-wrap.sh')) ? path.join(pw, 'chrome-wrap.sh')
  : readdirSync(pw, { withFileTypes: true }).filter(d => d.name.startsWith('chromium')).map(d => path.join(pw, d.name, 'chrome-linux', d.name.includes('headless') ? 'headless_shell' : 'chrome')).find(existsSync));
if (!chrome) { console.log('(sin Chromium: se salta la prueba de navegador; usa CHROME=/ruta)'); process.exit(0); }

await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const prof = mkdtempSync(path.join(tmpdir(), 'pmaker-'));
const port = 9300 + Math.floor(Math.random() * 500);
const ch = spawn(chrome, [`--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--headless', '--no-sandbox', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function tab() {
  let t; for (let i = 0; i < 50 && !t; i++) { await sleep(100); t = await fetch(`http://127.0.0.1:${port}/json/new?${base}/`, { method: 'PUT' }).then(r => r.json()).catch(() => null); }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => ws.on('open', r));
  let id = 0; const pend = new Map();
  ws.on('message', m => { const d = JSON.parse(m); pend.get(d.id)?.(d); });
  const cdp = (method, params) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await sleep(800);
  return {
    close: () => ws.close(),
    async ev(expression) {
      const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description ?? 'error en la página');
      return r.result?.result?.value;
    },
  };
}

try {
  const [A, B, C] = [await tab(), await tab(), await tab()];
  const setup = (rtc = true) => `(async () => {
    const { connect } = await import('/src/net/net.js');
    const net = window.net = await connect(undefined, WebSocket, ${rtc ? 'RTCPeerConnection' : 'null'});
    window.got = []; for (const k of ['ping', 'pong', 'me', 'hello']) net.onMsg(k, (d, from, host) => { got.push({ k, from, host, d }); if (k === 'ping') net.to(from, { k: 'pong', t: d.t }); });
    return net.id; })()`;
  const ida = await A.ev(setup()), idb = await B.ev(setup()), idc = await C.ev(setup(false));
  const code = await A.ev(`new Promise(r => { net.on('created', m => r(m.code)); net.send({ t: 'create', isPublic: false }); })`);
  await B.ev(`new Promise(r => { net.on('joined', r); net.send({ t: 'join', code: '${code}' }); })`);
  await C.ev(`new Promise(r => { net.on('joined', r); net.send({ t: 'join', code: '${code}' }); })`);

  let link = 'connecting';
  for (let i = 0; i < 80 && link === 'connecting'; i++) { await sleep(100); link = await B.ev(`net.linkTo(${ida})`); }
  assert.equal(link, 'direct', 'A y B (mismo equipo/red) quedan conectados directo');
  assert.equal(await A.ev(`net.linkTo(${idb})`), 'direct');
  let lc = 'connecting';   // A intenta con C hasta que vence el tiempo (mientras tanto, todo va por el servidor)
  for (let i = 0; i < 120 && lc === 'connecting'; i++) { await sleep(100); lc = await A.ev(`net.linkTo(${idc})`); }
  assert.equal(lc, 'server', 'C (sin WebRTC) queda por el servidor');
  console.log('✓ conexión directa: dos navegadores en la misma red se conectan sin el servidor');

  // Mensajes: B le habla al anfitrión directo; el anfitrión manda a todos (B directo, C por servidor)
  await B.ev(`net.toHost({ k: 'hello', n: 1 })`);
  await A.ev(`net.to('all', { k: 'me', slot: 0, ts: 1, s: [] })`);
  await sleep(300);
  const ga = await A.ev(`got`), gb = await B.ev(`got`), gc = await C.ev(`got`);
  assert(ga.some(m => m.k === 'hello' && m.from === idb && m.host === false), 'el anfitrión recibe a B (y sabe que no es anfitrión)');
  assert(gb.some(m => m.k === 'me' && m.from === ida && m.host === true), 'B recibe del anfitrión por el canal directo');
  assert(gc.some(m => m.k === 'me' && m.from === ida && m.host === true), 'C recibe lo mismo por el servidor');
  console.log('✓ conexión directa: los mensajes llegan a todos, directo o por servidor según se pueda');

  // Ida y vuelta: directo vs por servidor
  const rtt = async (P, to) => P.ev(`(async () => {
    const t = []; for (let i = 0; i < 20; i++) {
      const t0 = performance.now();
      await new Promise(r => { const off = net.onMsg('pong', d => { if (d.t === t0) { off(); r(); } }); net.to(${to}, { k: 'ping', t: t0 }); });
      t.push(performance.now() - t0);
    } return t.sort((a, b) => a - b)[10]; })()`);
  const direct = await rtt(A, idb), viaServer = await rtt(A, idc);
  console.log(`  ida y vuelta (mediana): directo ${direct.toFixed(1)} ms · por servidor ${viaServer.toFixed(1)} ms (aquí el servidor está en la misma máquina)`);

  // Si B se va, A lo saca y su conexión directa se cierra
  await B.ev(`net.close()`); await sleep(400);
  assert.equal(await A.ev(`net.members.includes(${idb})`), false);
  assert.equal(await A.ev(`net.linkTo(${idb})`), 'server');
  console.log('✓ conexión directa: al irse un jugador se cierra su conexión');
  await testDuels(A);
  await testCombat(A);
  await testSentries(A);
  await testExploration(A);
  for (const t of [A, B, C]) t.close();
} finally {
  ch.kill(); for (const c of wss.clients) c.terminate(); wss.close(); server.close();
  await sleep(300); rmSync(prof, { recursive: true, force: true });
}
