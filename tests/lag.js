// Retraso visual entre jugadores con red simulada (determinista): anfitrión + 2 invitados,
// 50 ms de latencia de una máquina a otra (vía servidor) con tirones al azar.
// Mide cuánto "atrás" ve cada máquina al personaje de otra.
import assert from 'node:assert/strict';
import { connect } from '../src/net/net.js';
import { RoomSession } from '../src/net/session.js';
import { World } from '../src/game/world.js';
import { createGuestWorld } from '../src/net/guest.js';

const DT = 1 / 60, LAT = +(process.env.LAT ?? 3), JITTER = +(process.env.JITTER ?? 3);   // en pasos: 3 = 50 ms; tirones de hasta +50 ms
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

// Servidor de salas falso: mismas reglas de reenvío que server.js, entrega con latencia
let frame = 0, nextId = 1, host = null;
const queue = [], conns = [];
class FakeWS {
  readyState = 1;
  constructor() { this.id = nextId++; conns.push(this); queueMicrotask(() => this.onmessage({ data: JSON.stringify({ t: 'welcome', id: this.id }) })); }
  send(raw) {
    const m = JSON.parse(raw);
    if (m.t !== 'relay') return;
    const msg = JSON.stringify({ t: 'relay', from: this.id, host: this === host, data: m.data }), dest = m.to ?? host.id;
    const to = conns.filter(o => o !== this && (dest === 'all' || dest === o.id));
    for (const o of to) {
      // los mensajes de una misma conexión llegan en orden (TCP): nunca antes que el anterior
      const at = Math.max(frame + LAT + Math.floor(rnd() * (JITTER + 1)), o.lastAt ?? 0);
      o.lastAt = at; queue.push({ at, o, msg });
    }
  }
  close() {}
}
const deliver = () => {
  for (let i = 0; i < queue.length;) if (queue[i].at <= frame) { const { o, msg } = queue.splice(i, 1)[0]; o.onmessage({ data: msg }); } else i++;
};

const [nH, nA, nB] = await Promise.all([1, 2, 3].map(() => connect('fake', FakeWS)));
host = conns[0];
for (const c of conns) c.onmessage({ data: JSON.stringify({ t: 'members', host: host.id, ids: conns.map(o => o.id) }) });   // sin WebRTC en Node: todo por el servidor
const app = { input: { ctrl: () => ({ held: {}, pressed: {} }), keyPressed: () => false }, go() {} };
const sH = new RoomSession(app, nH, { isHost: true, playerName: 'H' });
const sA = new RoomSession(app, nA, { isHost: false, playerName: 'A' });
const sB = new RoomSession(app, nB, { isHost: false, playerName: 'B' });
sH.mine = [{ device: 'kbL', char: 0 }];
sH.peers.set(nA.id, { name: 'A', players: [{ device: 'kbL', char: 1 }] });
sH.peers.set(nB.id, { name: 'B', players: [{ device: 'kbL', char: 2 }] });
sH.rebuild();
for (; frame < LAT + JITTER + 1; frame++) deliver();
assert.equal(sB.roster.length, 3);

const arena = { name: 'pista', rows: ['.'.repeat(300), '.'.repeat(300), '..P' + '.'.repeat(297), '#'.repeat(300)] };
const opts = sH.startAsHost([arena], 0);
const hw = new World(arena, opts.players); opts.onLoad(0, hw);
const guest = s => { const g = createGuestWorld(s, arena); s.ui = { snap: d => g.snap(d), me: d => g.me?.(d), patch: d => g.patch(d) }; return g; };
const gA = guest(sA), gB = guest(sB);
const run = { held: { right: true }, pressed: {} }, idle = { held: {}, pressed: {} };
const hostInput = { ...opts.input, ctrl: () => run };   // el anfitrión también corre

const truth = { A: [], H: [] }, seen = { BseesA: [], HseesA: [], BseesH: [] };
for (let f = 0; f < 240; f++, frame++) {
  deliver();
  gA.step(DT, { ctrl: () => run });
  gB.step(DT, { ctrl: () => idle });
  opts.input.step(); hw.update(DT, hostInput); opts.afterTick(hw);
  truth.A.push(gA.world.players[1].x); truth.H.push(hw.players[0].x);
  seen.BseesA.push(gB.world.players[1].rx ?? gB.world.players[1].x);
  seen.HseesA.push(hw.players[1].rx ?? hw.players[1].x);
  seen.BseesH.push(gB.world.players[0].rx ?? gB.world.players[0].x);
}
// ¿Hace cuántos pasos estuvo el personaje real donde se lo ve ahora? (promedio, ya corriendo)
const delayMs = (tr, se) => {
  let sum = 0, n = 0;
  for (let f = 120; f < 230; f++) {
    let d = 0; while (d < f && tr[f - d] > se[f] + 1e-6) d++;
    const a = tr[f - d], b = tr[f - d + 1] ?? a;   // fracción entre dos pasos
    sum += d - (b > a ? (se[f] - a) / (b - a) : 0); n++;
  }
  return sum / n * DT * 1000;
};
const r = { BseesA: delayMs(truth.A, seen.BseesA), HseesA: delayMs(truth.A, seen.HseesA), BseesH: delayMs(truth.H, seen.BseesH) };
const net = (LAT + JITTER / 2) * DT * 1000;
console.log(`  red: ${(LAT * DT * 1000).toFixed(0)} ms + tirones de hasta ${(JITTER * DT * 1000).toFixed(0)} ms (promedio ${net.toFixed(0)} ms)`);
console.log(`  retraso visual: invitado→invitado ${r.BseesA.toFixed(0)} ms · invitado→anfitrión ${r.HseesA.toFixed(0)} ms · anfitrión→invitado ${r.BseesH.toFixed(0)} ms`);

// Suave: lo que se ve avanza todos los pasos y parejo, aunque la red llegue a tirones
const steps = seen.BseesA.slice(121, 230).map((x, i) => x - seen.BseesA[120 + i]);
const avg = steps.reduce((a, b) => a + b) / steps.length;
const MAX = process.env.LAG_ONLY ? Infinity : 1;
if (MAX === 1) {
  for (const [k, v] of Object.entries(r)) assert(v < net + 60, `${k}: ${v.toFixed(0)} ms es demasiado (red ${net.toFixed(0)} ms)`);
  assert(steps.every(d => d > avg * 0.5 && d < avg * 1.5), 'el otro jugador se ve avanzar parejo');
  console.log('✓ retraso entre jugadores: un solo viaje por la red + interpolación corta, y se ve suave');
}

// Ahora los invitados pueden mandar a todos: pero sólo su propio estado. Órdenes falsas se ignoran.
for (let f = 0; f < LAT + JITTER + 2; f++, frame++) deliver();   // que llegue todo lo legítimo pendiente
const hostX = gA.world.players[0].x;
let gotSnap = false; const realSnap = sA.ui.snap; sA.ui.snap = d => { gotSnap = true; realSnap(d); };
nB.to('all', { k: 'snap', ts: 0, p: [], e: [], cr: [], s: [999, 0, 0, 'won', null, 0, 0, 0], fx: [] });   // B se hace pasar por el anfitrión
nB.to('all', { k: 'roster', roster: [] });
nB.to('all', { k: 'me', slot: 0, ts: 99, s: [hostX + 900, 0, 0, 0, 1, 1, false, 0, null, 1, true, false, false, false, 0, 0] });   // mover al del anfitrión
for (let f = 0; f < LAT + JITTER + 2; f++, frame++) deliver();
assert(!gotSnap && gA.world.coins !== 999 && sA.roster.length === 3, 'un invitado no puede mandar fotos ni listas falsas');
assert(Math.abs(gA.world.players[0].x - hostX) < 100, 'ni mover personajes ajenos');
console.log('✓ un invitado sólo puede mandar el estado de sus personajes');
