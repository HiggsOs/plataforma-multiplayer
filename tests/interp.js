// Interpolación: los demás jugadores y los enemigos se dibujan suaves aunque las fotos lleguen cada 2 pasos o a tirones.
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { createGuestWorld, GUEST_DELAY } from '../src/net/guest.js';
import { takeSnapshot } from '../src/net/sync.js';
import { Interpolator } from '../src/net/interp.js';

const DT = 1 / 60;
const arena = { name: 'pista', rows: ['........................................', '........................................', '........................................', '..P.....................e...............', '########################################'] };
const roster = [{ device: 'a', char: 0, slot: 0 }, { device: 'b', char: 0, slot: 1 }];
const runRight = { held: { right: true }, pressed: {} }, idle = { held: {}, pressed: {} };

// --- Invitado: fotos cada 2 pasos (≈30/s), el otro jugador corre a la derecha ---
const host = new World(arena, roster);
const session = { roster, isMine: r => r.slot === 0, net: { toHost() {} }, sendState() {} };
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
const lag = (other.x - other.rx) / other.vx;
assert(lag > GUEST_DELAY * 0.5 && lag < GUEST_DELAY * 2, `dibujado ~${GUEST_DELAY * 1000} ms atrás (${(lag * 1000).toFixed(0)} ms)`);
const enemy = g.world.entities.find(e => e.type === 'walker');
assert(enemy && Number.isFinite(enemy.rx), 'los enemigos también se suavizan');
console.log(`✓ interpolación del invitado: el otro jugador avanza parejo cada paso (~${(lag * 1000).toFixed(0)} ms de retraso visual)`);

// Teletransporte (reaparecer, portal): no se desliza por todo el mapa, salta de una
host.players[1].x = 40; host.players[1].vx = 0;
g.snap(JSON.parse(JSON.stringify(takeSnapshot(host))));
assert.equal(other.rx, 40, 'el teletransporte se dibuja al instante');
console.log('✓ interpolación: los teletransportes no se deslizan');

// --- Anfitrión: estados de invitados que llegan a tirones (2 juntos, luego ninguno, ...) ---
const it = new Interpolator(0.06);
const o = { k: 1 }, xs = [];
let t = 0, x = 0;
const arrivals = [1, 0, 2, 0, 1, 3, 0, 0, 1, 2, 1, 0, 2, 1, 0, 1];
for (let f = 0; f < 120; f++) {
  t += DT;
  for (let n = 0; n < arrivals[f % arrivals.length]; n++) { x += 5; it.push(1, t, x, 0); }
  it.smooth([o], q => q.k, t); xs.push(o.rx);
}
const hd = xs.slice(31).map((v, i) => v - xs[30 + i]);
assert(hd.filter(d => d === 0).length <= 3, 'casi nunca se queda congelado');
assert(Math.max(...hd) <= 15.01, `nunca salta más de 3 mensajes de golpe (máx ${Math.max(...hd).toFixed(1)})`);
console.log('✓ interpolación del anfitrión: los invitados se ven suaves aunque sus mensajes lleguen a tirones');

// Lo que desaparece se olvida
it.smooth([], q => q.k, t);
assert.equal(it.buf.size, 0);
console.log('✓ interpolación: se olvida de lo que ya no existe');
