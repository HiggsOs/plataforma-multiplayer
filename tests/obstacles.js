// Obstáculos de terreno: cinta transportadora, interruptor y bloques de color, ventilador, lava y ácido.
import assert from 'node:assert/strict';
import { World } from '../src/game/world.js';
import { TILES } from '../src/game/tiles.js';
import { createGuestWorld } from '../src/net/guest.js';
import { takeSnapshot } from '../src/net/sync.js';

const idle = { held: {}, pressed: {} };
const run = (w, frames, ctrl = () => idle) => { for (let f = 0; f < frames; f++) w.update(1 / 60, { ctrl: () => ctrl(f) }); };
const one = (rows, char = 0, rot) => { const w = new World({ name: 't', rows, rot }, [{ device: 'b', char }]); return [w, w.players[0]]; };
const rotRows = (rows, marks) => rows.map((r, y) => r.replace(/./g, (c, x) => marks[`${x},${y}`] ?? '0'));

// --- Cinta transportadora ---
for (const [ch, sign] of [['>', 1], ['<', -1]]) {
  const [w, p] = one(['#..................#', '#..................#', '#........P.........#', '#' + ch.repeat(18) + '#']);
  run(w, 30); const x0 = p.x; run(w, 60);
  assert(Math.abs(p.x - x0 - sign * 170) < 3, `la cinta ${ch} arrastra ~170 px/s (movió ${(p.x - x0).toFixed(0)})`);
  assert(p.onGround);
}
{
  const [w, p] = one(['#......#', '#......#', '#..P...#', '#>>>>>>#']);
  run(w, 300);
  assert(Math.abs(p.x + p.w - 7 * 32) < 0.5 && !p.dead, 'la cinta te deja contra la pared, sin meterte en ella');
}
console.log('✓ cinta transportadora: arrastra hacia su lado y no te mete en la pared');

// --- Interruptor y bloques de color ---
{
  const rows = ['............', '............', '...!........', '............', '............', '...P..rrbb..', '############'];
  const [w, p] = one(rows);
  run(w, 20);
  assert(w.level.def(6, 5).solid && !w.level.def(8, 5).solid, 'al empezar: rojos sólidos, azules no');
  run(w, 40, f => ({ held: { jump: true }, pressed: { jump: f === 0 } }));   // salta y golpea el interruptor con la cabeza
  assert(w.colorOn, 'golpear el interruptor desde abajo lo activa');
  assert(!w.level.def(6, 5).solid && w.level.def(8, 5).solid, 'activado: rojos apagados, azules sólidos');
  assert.equal(w.level.get(3, 2), '¡', 'el interruptor cambia de color');
  run(w, 40);
  w.switchCd = 0; w.toggleColors(); run(w, 1);
  assert(w.level.def(6, 5).solid && !w.level.def(8, 5).solid, 'otra vez: vuelven los rojos');

  // Un bloque que tiene que aparecer donde está alguien espera a que se vaya
  Object.assign(p, { x: 8 * 32 + 4, y: 5 * 32 + 6, vx: 0, vy: 0 });
  w.switchCd = 0; w.toggleColors(); run(w, 1);
  assert(!w.level.def(8, 5).solid && w.level.def(9, 5).solid, 'el azul ocupado espera; el libre aparece');
  Object.assign(p, { x: 2 * 32, y: 5 * 32 + 6 }); run(w, 1);
  assert(w.level.def(8, 5).solid, 'cuando se quita, aparece');
  assert(!Object.keys(TILES).filter(ch => TILES[ch].hidden).some(ch => '!rbfla><'.includes(ch)), 'los estados internos no son tiles del editor');
}
console.log('✓ interruptor: alterna rojos y azules, y no encierra a nadie');

// --- Ventilador ---
{
  const rows = ['..........', '..........', '..........', '..........', '..........', '..........', '..........', '..........', '..P.......', '..f.......', '##########'];
  const [w, p] = one(rows);
  run(w, 10); const y0 = p.y;
  let top = y0; for (let f = 0; f < 120; f++) { run(w, 1); top = Math.min(top, p.y); }
  assert((y0 - top) / 32 > 3.5 && (y0 - top) / 32 < 7, `el ventilador te levanta (subió ${((y0 - top) / 32).toFixed(1)} bloques)`);
  const rows2 = ['#..........', '#..........', '#P.........', '#f.........', '###########'];
  const [w2, q] = one(rows2, 0, rotRows(rows2, { '1,3': '1' }));   // girado: sopla a la derecha, a la altura del jugador
  Object.assign(q, { x: 32 * 2 + 4, y: 3 * 32 + 6 }); const x0 = q.x; run(w2, 30);
  assert(q.x - x0 > 70, `girado a la derecha empuja de lado (${(q.x - x0).toFixed(0)} px)`);
}
console.log('✓ ventilador: sopla hacia arriba y de costado');

// --- Lava y ácido ---
{
  const rows = ['..........', '..........', '..P.......', '##llaa####'];
  const [w, p] = one(rows);
  Object.assign(p, { power: 'fire', invuln: 0, x: 2 * 32 + 5, y: 3 * 32 + 2 }); run(w, 1);
  assert(p.dead, 'la lava mata aunque tengas poder');

  const [w2, q] = one(rows);
  Object.assign(q, { power: 'fire', invuln: 0, x: 4 * 32 + 5, y: 3 * 32 + 2, vy: 100 }); run(w2, 1);
  assert(!q.dead && q.power === null && q.vy < -500, 'el ácido te quita el poder y te escupe hacia arriba');
  Object.assign(q, { invuln: 0, x: 4 * 32 + 5, y: 3 * 32 + 2, vy: 100 }); run(w2, 1);
  assert(q.dead, 'sin poder, el ácido mata');
}
{
  // El hielo congela el ácido: puente que se derrite a los 5 s
  const rows = ['..............', '..............', '..P...........', '####aaaaa#####'];
  const [w, p] = one(rows);
  run(w, 20); p.power = 'ice';
  run(w, 30, f => ({ held: {}, pressed: { power: f === 0 } }));
  const frozen = [4, 5, 6, 7, 8].filter(x => w.level.get(x, 3) === 'ä');
  assert.equal(frozen.length, 5, `la bola de hielo congela el ácido a su paso (${frozen.length}/5)`);
  run(w, 60 * 2, () => ({ held: { right: true }, pressed: {} }));
  assert(!p.dead && p.x > 9 * 32, 'se cruza caminando por el ácido congelado');
  run(w, 60 * 4);
  assert([4, 5, 6, 7, 8].every(x => w.level.get(x, 3) === 'a'), 'a los 5 s se derrite');
}
console.log('✓ lava mata siempre; ácido quita el poder y escupe; el hielo lo congela un rato');

// --- En línea: el interruptor lo activa el anfitrión y el invitado lo ve ---
{
  const rows = ['............', '............', '...!........', '............', '............', '...P..rrbb..', '############'];
  const roster = [{ slot: 0, owner: 'h', char: 0, device: 'k' }, { slot: 1, owner: 'g', char: 0, device: 'b' }];
  const host = new World({ name: 't', rows }, roster.map(r => ({ ...r, remote: r.owner === 'g' })));
  const sent = [];
  const session = { roster, isMine: r => r.owner === 'g', sendState() {}, net: { toHost: m => sent.push(m) } };
  const g = createGuestWorld(session, { name: 't', rows });
  for (let f = 0; f < 60; f++) {
    host.update(1 / 60, { ctrl: () => idle });
    g.step(1 / 60, { ctrl: () => ({ held: { jump: true }, pressed: { jump: f === 20 } }) });
  }
  assert.equal(sent.filter(m => m.k === 'switch').length, 1, 'el invitado avisa una sola vez al anfitrión');
  assert(!g.world.colorOn, 'el invitado no lo cambia por su cuenta');
  host.toggleColors(); host.update(1 / 60, { ctrl: () => idle });
  g.snap(takeSnapshot(host)); g.step(1 / 60, { ctrl: () => idle });
  assert(g.world.colorOn && g.world.level.def(8, 5).solid && !g.world.level.def(6, 5).solid, 'con la foto, el invitado ve los bloques cambiados');

  const acid = new World({ name: 'a', rows: ['....', '..P.', 'aaaa'] }, roster.map(r => ({ ...r, remote: r.owner === 'g' })));
  const g2 = createGuestWorld(session, { name: 'a', rows: ['....', '..P.', 'aaaa'] });
  acid.freezeAcid(1, 2); g2.snap(takeSnapshot(acid));
  assert.equal(g2.world.level.get(1, 2), 'ä', 'el invitado ve el ácido congelado');
  run(acid, 60 * 6); g2.snap({ ...takeSnapshot(acid), ts: 99 });
  assert.equal(g2.world.level.get(1, 2), 'a', 'y lo ve derretirse');
}
console.log('✓ en línea: interruptor y ácido congelado llegan al invitado');
