// Interpolación: los demás jugadores y los enemigos se dibujan suaves aunque las fotos lleguen cada 2 pasos o a tirones.
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { createGuestWorld } from '../src/net/guest.js';
import { takeSnapshot } from '../src/net/sync.js';
import { Interpolator } from '../src/net/interp.js';

const DT = 1 / 60;
const arena = { name: 'pista', rows: ['........................................', '........................................', '........................................', '..P.....................e...............', '########################################'] };
const roster = [{ device: 'a', char: 0, slot: 0 }, { device: 'b', char: 0, slot: 1 }];
const runRight = { held: { right: true }, pressed: {} }, idle = { held: {}, pressed: {} };

// --- Invitado: fotos cada 2 pasos (≈30/s), el otro jugador corre a la derecha ---
const host = new World(arena, roster);
const session = { roster, isMine: r => r.slot === 0, net: { toHost() {}, to() {} }, sendState() {} };
const g = createGuestWorld(session, arena);
const other = g.world.players[1];
const raw = [], smooth = [];
for (let f = 0; f < 90; f++) {
  host.update(DT, { ctrl: d => d === 'b' ? runRight : idle });
  if (f % 2 === 0) g.snap(JSON.parse(JSON.stringify(takeSnapshot(host))));
  g.step(DT, { ctrl: () => idle });
  raw.push(other.x); smooth.push(other.rx);
}
const deltas = a => a.slice(41).map((x, i) => x - a[40 + i]);   // ya corriendo a velocidad constante
assert(deltas(raw).some(d => d === 0) && Math.max(...deltas(raw)) > 0, 'sin interpolar: se queda quieto un paso y salta el siguiente');
const ds = deltas(smooth);
assert(ds.every(d => d > 0), 'interpolado: avanza todos los pasos');
assert(Math.max(...ds) / Math.min(...ds) < 1.5, `interpolado: pasos parejos (${Math.min(...ds).toFixed(2)}..${Math.max(...ds).toFixed(2)})`);
const lag = (host.players[1].x - other.rx) / other.vx;   // cuánto atrás de donde realmente está
assert(lag > 0.02 && lag < 0.07, `con fotos cada 33 ms se dibuja poco atrás (${(lag * 1000).toFixed(0)} ms)`);
const enemy = g.world.entities.find(e => e.type === 'walker');
assert(enemy && Number.isFinite(enemy.rx), 'los enemigos también se suavizan');
console.log(`✓ interpolación del invitado: el otro jugador avanza parejo cada paso (~${(lag * 1000).toFixed(0)} ms de retraso visual)`);

// Teletransporte (reaparecer, portal): no se desliza por todo el mapa, salta de una
host.players[1].x = 40; host.players[1].vx = 0;
g.snap(JSON.parse(JSON.stringify(takeSnapshot(host))));
assert.equal(other.rx, 40, 'el teletransporte se dibuja al instante');
console.log('✓ interpolación: los teletransportes no se deslizan');

// --- Mensajes enviados cada paso que llegan a tirones (2 juntos, luego ninguno, ...) ---
const it = new Interpolator();
const o = { k: 1 }, xs = [];
let t = 0, sent = 0, x = 0;
const arrivals = [1, 0, 2, 0, 1, 3, 0, 0, 1, 2, 1, 0, 2, 1, 0, 2];   // 16 mensajes cada 16 pasos, desparejos
for (let f = 0; f < 240; f++) {
  t += DT;
  for (let n = 0; n < arrivals[f % arrivals.length]; n++) { sent += DT; x += 5; it.push(1, x, 0, t, sent, 'a'); }
  it.smooth([o], q => q.k, t); xs.push(o.rx);
}
const hd = xs.slice(121).map((v, i) => v - xs[120 + i]);
assert(hd.every(d => d > 4 && d < 6), `con la hora de envío se ve parejo aunque llegue a tirones (${Math.min(...hd).toFixed(2)}..${Math.max(...hd).toFixed(2)})`);
const delay = (x - o.rx) / 5 * DT;
assert(delay < 0.09, `el retraso se ajusta a lo irregular de la red (${(delay * 1000).toFixed(0)} ms)`);
console.log(`✓ interpolación: mensajes a tirones se ven parejos, con ${(delay * 1000).toFixed(0)} ms de retraso adaptable`);

// Red estable: el retraso baja solo
const st = new Interpolator(), so = { k: 1 };
for (let f = 1; f <= 240; f++) { st.push(1, f * 5, 0, f * DT + 0.05, f * DT, 'b'); st.smooth([so], q => q.k, f * DT + 0.05); }
const sd = (240 * 5 - so.rx) / 5 * DT;
assert(sd < 0.03, `con red estable el retraso extra es mínimo (${(sd * 1000).toFixed(0)} ms)`);
console.log(`✓ interpolación: con red estable sólo agrega ${(sd * 1000).toFixed(0)} ms`);

// Lo que desaparece se olvida
it.smooth([], q => q.k, t);
assert.equal(it.buf.size, 0);
console.log('✓ interpolación: se olvida de lo que ya no existe');

// El emisor se traba medio segundo (por ejemplo, el celular cambió de app): después vuelve a verse suave
const fr = new Interpolator(), fo = { k: 1 }, fx = [];
let ft = 0, fs = 0, fxp = 0;
for (let f = 0; f < 600; f++) {
  ft += DT;
  if (f === 200) ft += 0.5;   // 0,5 s sin mensajes; el emisor sigue desde donde estaba
  fs += DT; fxp += 5; fr.push(1, fxp, 0, ft, fs, 'c'); fr.smooth([fo], q => q.k, ft); fx.push(fo.rx);
}
const fd = fx.slice(-100).map((v, i, a) => i && v - a[i - 1]).slice(1);
assert(fd.every(d => d > 4 && d < 6), 'después de una trabada vuelve a verse parejo');
assert((fxp - fo.rx) / 5 * DT < 0.05, 'y con retraso corto otra vez');
console.log('✓ interpolación: se recupera sola después de que el emisor se traba');
