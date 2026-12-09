// Prueba rápida sin navegador: carga cada mundo, simula jugadores con un "bot" tonto
// y verifica que nada explota + que compartir por enlace ida/vuelta funciona.
import { WORLDS } from '../src/worlds.js';
import { World } from '../src/game/world.js';
import { Level } from '../src/game/level.js';
import { CHARACTERS } from '../src/game/player.js';
import { encodeLevel, decodeLevel } from '../src/core/storage.js';
import { Saves, newSave, isUnlocked, recordClear, parseSave, clearedCount } from '../src/core/saves.js';
import assert from 'node:assert/strict';

const fakeInput = frame => ({ ctrl: () => {
  const jump = frame % 50 < 20, dash = frame % 90 === 0;
  return { held: { right: true, jump }, pressed: { jump: frame % 50 === 0, dash, down: frame % 120 === 60 } };
} });

for (const data of WORLDS) {
  const lv = new Level(data);
  assert(data.rows.every(r => r.length === lv.w), `${data.name}: filas de distinto ancho`);
  assert(data.rows.join('').includes('P') && data.rows.join('').includes('G'), `${data.name}: falta P o G`);
  const roster = CHARACTERS.map((_, i) => ({ device: 'bot', char: i }));
  const w = new World(data, roster);
  let maxX = 0;
  for (let f = 0; f < 60 * 30 && w.state === 'play'; f++) {
    w.update(1 / 60, fakeInput(f));
    maxX = Math.max(maxX, ...w.players.map(p => p.x / 32));
  }
  console.log(`✓ ${data.name.padEnd(26)} ${lv.w}x${lv.h}  avance máx: ${maxX.toFixed(0)}/${lv.w}  muertes: ${w.deaths}  monedas: ${w.coins}/${w.coinsTotal}  ${w.state}`);
}

const code = await encodeLevel(WORLDS[1]);
assert.deepEqual(await decodeLevel(code), { name: WORLDS[1].name, rows: WORLDS[1].rows, ...(WORLDS[1].rot && { rot: WORLDS[1].rot }) });
console.log(`✓ enlace compartido ida/vuelta (${code.length} caracteres)`);

// --- Poderes ---
const arena = { name: 'arena', rows: ['....................', '....................', '....................', '....................', '..P...........e.....', '####################'] };
const run = (w, frames, ctrl) => { for (let f = 0; f < frames; f++) w.update(1 / 60, { ctrl: () => ctrl(f) }); };
const idle = { held: {}, pressed: {} };
const shoot = f => ({ held: {}, pressed: { power: f === 30 } });

let w = new World(arena, [{ device: 'b', char: 0 }]);
w.players[0].power = 'fire';
run(w, 120, shoot);
assert(!w.entities.some(e => e.type === 'walker'), 'el fuego debería matar al enemigo');
console.log('✓ fuego mata enemigos');

w = new World(arena, [{ device: 'b', char: 0 }]);
w.players[0].power = 'ice';
run(w, 90, shoot);
const frozen = w.entities.find(e => e.type === 'walker');
assert(frozen?.frozen > 0, 'el hielo debería congelar');
const p = w.players[0];
Object.assign(p, { x: frozen.x + 2, y: frozen.y - 60, vx: 0, vy: 0 });
run(w, 30, () => idle);
assert(p.onGround && Math.abs(p.y + p.h - frozen.y) < 1 && !p.dead, 'se debería poder parar sobre el enemigo congelado');
console.log('✓ hielo congela y el enemigo sirve de plataforma');

{
  const measure = power => {
    const w = new World(arena, [{ device: 'b', char: 0 }]);
    w.players[0].power = power; run(w, 90, () => idle);
    const y0 = w.players[0].y; let top = y0;
    for (let f = 0; f < 180; f++) { w.update(1 / 60, { ctrl: () => ({ held: { jump: true }, pressed: { jump: f === 0 } }) }); top = Math.min(top, w.players[0].y); }
    return (y0 - top) / 32;
  };
  const normal = measure(null), moon = measure('moon');
  assert(moon > normal * 2, 'la luna debería saltar mucho más alto');
  console.log(`✓ altura de salto: normal ${normal.toFixed(1)} bloques, luna ${moon.toFixed(1)} bloques`);
}

w = new World(arena, [{ device: 'b', char: 0 }]);
Object.assign(w.players[0], { power: 'fire', invuln: 0 });
w.hurt(w.players[0]);
assert(!w.players[0].dead && w.players[0].power === null, 'un golpe con poder quita el poder');
console.log('✓ un golpe con poder quita el poder en vez de matar');

// Recoger poderes: se consumen, no se acumulan, no se gastan si ya lo tienes
{
  const lvl = { name: 'pickups', rows: ['..........', '..........', '..PFII....', '##########'] };
  const w = new World(lvl, [{ device: 'b', char: 0 }]);
  const p = w.players[0];
  const count = t => w.entities.filter(e => e.type === 'powerup' && e.power === t).length;
  run(w, 200, () => ({ held: { right: true }, pressed: {} }));
  assert.equal(p.power, 'ice', 'el último poder tomado reemplaza al anterior');
  assert.equal(count('fire'), 0, 'el poder de fuego tomado desaparece');
  assert.equal(count('ice'), 1, 'el segundo hielo no se gasta si ya tienes hielo');
  console.log('✓ poderes: se consumen, uno a la vez, y no se gastan repetidos');
}

// Orbes: una habilidad extra a la vez
{
  const lvl = { name: 'orbes', rows: ['..........', '..........', '..PDWD....', '##########'] };
  const w = new World(lvl, [{ device: 'b', char: 3 }]);   // Gema: no tiene doble salto ni salto de pared
  const p = w.players[0];
  run(w, 200, () => ({ held: { right: true }, pressed: {} }));
  const extras = p.abilities.filter(a => !p.char.abilities.includes(a));
  assert.deepEqual(extras, ['doubleJump'], 'sólo una habilidad extra, la del último orbe');
  assert.equal(w.entities.filter(e => e.type === 'orb').length, 0, 'los tres orbes se consumieron');
  const cubo = new World(lvl, [{ device: 'b', char: 0 }]);   // Cubo ya tiene salto de pared
  run(cubo, 200, () => ({ held: { right: true }, pressed: {} }));
  assert.equal(cubo.entities.filter(e => e.type === 'orb' && e.ability === 'wallJump').length, 1, 'un orbe de algo que ya tienes no se gasta');
  console.log('✓ orbes: una habilidad extra a la vez');
}

// Meta: saltar por encima con luna también cuenta
{
  const lvl = { name: 'meta', rows: ['....................', '....................', '....................', '....................',
    '....................', '....................', '....................', '..P.......G.........', '####################'] };
  const w = new World(lvl, [{ device: 'b', char: 0 }]);
  const p = w.players[0];
  p.power = 'moon';
  let maxAbove = 0;
  for (let f = 0; f < 240 && w.state === 'play'; f++) {
    w.update(1 / 60, { ctrl: () => ({ held: { right: true, jump: true }, pressed: { jump: f % 40 === 0 } }) });
    maxAbove = Math.max(maxAbove, (7 * 32 - p.y) / 32);
  }
  assert.equal(w.state, 'won', 'pasar por encima de la meta debería ganar');
  console.log(`✓ meta: cruzarla saltando por encima también cuenta (subió ${maxAbove.toFixed(1)} bloques)`);
}

// Portal de gravedad
{
  const lvl = { name: 'portal', rows: ['##########', '..........', '..........', '..........', '..........', '.P.V......', '##########'] };
  const w = new World(lvl, [{ device: 'b', char: 0 }]);
  const p = w.players[0];
  run(w, 90, () => ({ held: { right: true }, pressed: {} }));
  assert.equal(p.gdir, -1, 'el portal invierte la gravedad');
  assert(p.onGround && Math.abs(p.y - 32) < 1, 'con gravedad invertida se camina por el techo');
  console.log('✓ portal: invierte la gravedad y se camina por el techo');

  // pisar a un enemigo desde abajo con gravedad invertida
  const lvl2 = { name: 'pisar', rows: ['##########', '..........', '..........', '..........', '....e.....', '...====...', '..........', '..........', '..........', '.P........', '##########'] };
  const w2 = new World(lvl2, [{ device: 'b', char: 0 }]);
  const q = w2.players[0], e = w2.entities[0];
  run(w2, 30, () => idle);   // que el enemigo se asiente sobre la plataforma
  Object.assign(q, { gdir: -1, x: e.x + 2, y: e.y + e.h + 60, vy: -300, invuln: 0 });
  run(w2, 20, () => idle);
  assert(!q.dead && !w2.entities.some(o => o.type === 'walker'), 'invertido, se pisa al enemigo desde abajo');
  console.log('✓ portal: con gravedad invertida se pisa a los enemigos desde abajo');
}

// Mundo 1-5: un bot cruza el primer lago de lava por el techo (saltando el hueco) y el pasillo bajo sólo corriendo
{
  const data = WORLDS.find(l => l.name.startsWith('1-5'));
  const w = new World(data, [{ device: 'b', char: 0 }]);
  const p = w.players[0];
  for (let f = 0; f < 60 * 12 && !p.dead && p.x < 40 * 32; f++) {
    const tx = (p.x + p.w / 2) / 32;
    w.update(1 / 60, { ctrl: () => ({ held: { right: true, jump: tx > 19 && tx < 23 }, pressed: { jump: p.onGround && tx > 19.2 && tx < 20.2 } }) });
  }
  assert(!p.dead && p.x >= 40 * 32 && p.gdir === 1, `1-5: cruza la lava por el techo y vuelve al suelo (x=${(p.x / 32).toFixed(1)}, muerto=${p.dead}, g=${p.gdir})`);
  const cp = w.entities.find(e => e.type === 'checkpoint' && e.x > 120 * 32 && e.x < 135 * 32);
  Object.assign(p, { x: cp.x, y: cp.y + cp.h - p.h, vx: 0, vy: 0 });
  for (let f = 0; f < 60 * 12 && !p.dead && p.x < 184 * 32; f++) w.update(1 / 60, { ctrl: () => ({ held: { right: true }, pressed: {} }) });
  assert(!p.dead && p.x >= 184 * 32 && p.gdir === 1, `1-5: el pasillo bajo se cruza cambiando de gravedad (x=${(p.x / 32).toFixed(1)}, muerto=${p.dead})`);
  console.log('✓ 1-5 Gravedad al revés: lago por el techo y pasillo de portales');
}

// Mundo 1-6 (difícil): sólo dos checkpoints; el muro rojo no deja pasar hasta golpear el interruptor, y entonces aparece el puente azul
{
  const data = WORLDS.find(l => l.name.startsWith('1-6'));
  const w = new World(data, [{ device: 'b', char: 0 }]);
  const p = w.players[0], count = t => w.entities.filter(e => e.type === t).length;
  assert(count('checkpoint') === 2 && count('mover') === 2 && count('cannon') >= 3, '1-6: dos checkpoints, dos plataformas móviles y varios cañones');
  const cp = w.entities.find(e => e.type === 'checkpoint' && e.x > 170 * 32);
  const go = (jumpAt) => {
    Object.assign(p, { x: cp.x, y: cp.y + cp.h - p.h, vx: 0, vy: 0, dead: false });
    for (let f = 0; f < 60 * 8 && !p.dead && p.x < 201 * 32; f++) {
      const tx = (p.x + p.w / 2) / 32;
      w.update(1 / 60, { ctrl: () => ({ held: { right: true, jump: jumpAt && tx > jumpAt - 0.5 && tx < jumpAt + 1 }, pressed: { jump: jumpAt && p.onGround && tx > jumpAt - 0.5 && tx < jumpAt } }) });
    }
  };
  go(0);
  assert(p.x < 189 * 32, `1-6: el muro rojo frena a quien no golpea el interruptor (x=${(p.x / 32).toFixed(1)})`);
  go(185.6);
  assert(!p.dead && p.x >= 201 * 32, `1-6: tras golpear el interruptor se cruza el puente azul (x=${(p.x / 32).toFixed(1)}, muerto=${p.dead})`);
  console.log('✓ 1-6 Fábrica: interruptor, muro rojo y puente azul');
}

// --- Rotación de bloques ---
{
  const mk = (rows, rot) => ({ name: 't', rows, rot });
  const at = (w, f) => { const p = w.players[0]; Object.assign(p, f); return p; };

  // Plataforma girada 180°: con gravedad invertida se camina por debajo
  let w = new World(mk(['..........', '..........', '...====...', '..........', '..........', '.P........', '##########'],
                       ['0000000000', '0000000000', '0002222000', '0000000000', '0000000000', '0000000000', '0000000000']), [{ device: 'b', char: 0 }]);
  let p = at(w, { gdir: -1, x: 4 * 32 + 4, y: 4 * 32, vx: 0, vy: 0 });
  run(w, 40, () => idle);
  assert(p.onGround && Math.abs(p.y - 3 * 32) < 1, `invertido se para bajo la plataforma girada (y=${p.y})`);
  // ...y con gravedad normal se atraviesa cayendo desde arriba
  w = new World(mk(['..........', '...====...', '..........', '.P........', '##########'], ['0000000000', '0002222000', '0000000000', '0000000000', '0000000000']), [{ device: 'b', char: 0 }]);
  p = at(w, { x: 4 * 32 + 4, y: 0, vy: 0 });
  run(w, 40, () => idle);
  assert(p.onGround && Math.abs(p.y + p.h - 4 * 32) < 1, 'normal atraviesa la plataforma girada desde arriba y llega al suelo');
  console.log('✓ plataforma girada 180°: sostiene con gravedad invertida y se atraviesa desde arriba');

  // Plataforma de costado (cara derecha): se pasa de izquierda a derecha, pero no de vuelta
  const side = mk(['..........', '..........', '.....=....', '.....=....', '.P...=....', '##########'], ['0000000000', '0000000000', '0000010000', '0000010000', '0000010000', '0000000000']);
  w = new World(side, [{ device: 'b', char: 0 }]);
  run(w, 60, () => ({ held: { right: true }, pressed: {} }));
  p = w.players[0];
  assert(p.x > 6 * 32, 'cruza la pared atravesable en su dirección');
  run(w, 90, () => ({ held: { left: true }, pressed: {} }));
  assert(Math.abs(p.x - 6 * 32) < 1, `no puede volver: la cara derecha lo frena (x=${(p.x / 32).toFixed(2)})`);
  console.log('✓ plataforma de costado: puerta de un solo sentido');

  // Pinchos girados 180° (apuntan abajo): la parte peligrosa queda arriba del tile
  w = new World(mk(['..........', '....^.....', '..........', '.P........', '##########'], ['0000000000', '0000200000', '0000000000', '0000000000', '0000000000']), [{ device: 'b', char: 0 }]);
  p = at(w, { x: 4 * 32 + 4, y: 1 * 32 + 20, invuln: 0 });   // en la mitad de abajo: zona segura
  run(w, 1, () => idle);
  assert(!p.dead, 'la base de los pinchos girados no hace daño');
  p = at(w, { x: 4 * 32 + 4, y: 1 * 32 - 14, vy: 0, invuln: 0 });
  run(w, 1, () => idle);
  assert(p.dead, 'la punta de los pinchos girados sí hace daño');
  console.log('✓ pinchos girados: el daño gira con ellos');

  // Resorte de costado: lanza horizontalmente
  w = new World(mk(['..........', '..........', '..........', '.......s..', '.P.....#..', '##########'], ['0000000000', '0000000000', '0000000000', '0000000300', '0000000000', '0000000000']), [{ device: 'b', char: 0 }]);
  p = at(w, { x: 6 * 32 + 6, y: 3 * 32 + 3, vx: 200 });
  let minVx = 0;
  for (let f = 0; f < 10; f++) { w.update(1 / 60, { ctrl: () => ({ held: { right: true }, pressed: {} }) }); minVx = Math.min(minVx, p.vx); }
  assert(minVx < -500, `el resorte girado a la izquierda lanza hacia la izquierda (vx=${minVx.toFixed(0)})`);
  console.log('✓ resorte girado: impulsa en la dirección de su cara');

  // La rotación viaja en el enlace y en toData
  const data = new Level(side).toData();
  assert.deepEqual((await decodeLevel(await encodeLevel(data))).rot, side.rot);
  assert.equal(new Level({ name: 'plano', rows: ['P..G', '####'] }).toData().rot, undefined, 'sin giros no se guarda la capa de rotación');
  console.log('✓ la rotación se guarda en el enlace compartido');
}

// --- Sierras y drones ---
{
  const mk = (rows, rot) => ({ name: 't', rows, rot });
  const one = lvl => new World(lvl, [{ device: 'b', char: 0 }]);

  // Sierra horizontal: va, choca con la pared y vuelve
  let w = one(mk(['..........', '..........', '.#.Z....#.', '.P........', '##########']));
  const saw = w.entities.find(e => e.type === 'saw');
  let minX = Infinity, maxX = 0;
  for (let f = 0; f < 60 * 6; f++) { w.update(1 / 60, { ctrl: () => idle }); minX = Math.min(minX, saw.x); maxX = Math.max(maxX, saw.x); }
  assert(minX < 2 * 32 + 8 && maxX > 7 * 32 - 30, `la sierra recorre de pared a pared (${(minX / 32).toFixed(1)}..${(maxX / 32).toFixed(1)})`);
  console.log('✓ sierra móvil: va y vuelve entre paredes');

  // Sierra girada (rotación 1) baja y sube; tocarla mata
  w = one(mk(['..........', '...Z......', '..........', '..........', '.P........', '##########'], ['0000000000', '0001000000', '0000000000', '0000000000', '0000000000', '0000000000']));
  const vsaw = w.entities.find(e => e.type === 'saw'), y0 = vsaw.y;
  run(w, 30, () => idle);
  assert(vsaw.y > y0 + 20 && vsaw.x === 3 * 32 + 3, 'la sierra girada se mueve en vertical');
  const p = w.players[0];
  Object.assign(p, { x: vsaw.x + 2, y: vsaw.y + 2, invuln: 0 });
  run(w, 1, () => idle);
  assert(p.dead, 'tocar una sierra mata');
  console.log('✓ sierra girada: se mueve en vertical y hace daño');

  // Dron: dispara cuando te ve, no a través de paredes ni si estás detrás
  const drone = (rows) => { const w = one(mk(rows)); return [w, w.entities.find(e => e.type === 'drone'), w.players[0]]; };
  let [dw, d, dp] = drone(['............', '............', '............', '........R...', '.P..........', '############']);
  let shots = 0;
  for (let f = 0; f < 150; f++) { dw.update(1 / 60, { ctrl: () => idle }); shots += dw.entities.filter(e => e.type === 'bullet' && !e.counted && (e.counted = true)).length; }
  assert.equal(d.state, 'alert', 'el dron ve al jugador en su cono');
  assert(shots >= 1 && dw.deaths >= 1, `y le dispara hasta acertar (disparos: ${shots}, muertes: ${dw.deaths})`);
  console.log('✓ dron: te ve y dispara');
  // Ritmo: primer disparo al poco de verte y después seguido
  [dw, d, dp] = drone(['............', '............', '............', '........R...', '.P..........', '############']);
  dp.invuln = 99;   // que no muera, para contar varios disparos
  const firstSeen = [], shotAt = [];
  for (let f = 0; f < 120; f++) {
    dw.update(1 / 60, { ctrl: () => idle });
    if (d.state === 'alert' && !firstSeen.length) firstSeen.push(f);
    for (const e of dw.entities) if (e.type === 'bullet' && !e.counted) { e.counted = true; shotAt.push(f); }
  }
  const firstMs = (shotAt[0] - firstSeen[0]) * 1000 / 60;
  assert(firstMs <= 300, `primer disparo ${firstMs.toFixed(0)} ms después de verte`);
  assert(shotAt.length >= 3, `dispara seguido mientras te ve (${shotAt.length} en 2 s)`);
  console.log(`✓ dron: primer disparo a los ${firstMs.toFixed(0)} ms y ${shotAt.length} disparos en 2 s`);

  [dw, d] = drone(['............', '............', '.....#......', '.....#..R...', '.P...#......', '############']);
  run(dw, 120, () => idle);
  assert(d.state === 'patrol' && !dw.entities.some(e => e.type === 'bullet'), 'una pared bloquea la visión del dron');
  [dw, d] = drone(['............', '............', '............', '...R........', '.........P..', '############']);
  d.dir = -1; d.home = 1e9;   // mirando a la izquierda, jugador a la derecha (a su espalda)
  run(dw, 1, () => idle);
  assert.equal(d.state, 'patrol', 'el dron no ve hacia atrás');
  console.log('✓ dron: no ve a través de paredes ni hacia atrás');

  // Pisar al dron lo destruye; congelado deja de disparar y sirve de plataforma
  [dw, d, dp] = drone(['............', '............', '............', '...R........', '..........P.', '############']);
  Object.assign(dp, { x: d.x + 2, y: d.y - 40, vy: 300, invuln: 0 });
  run(dw, 20, () => idle);
  assert(!dw.entities.some(e => e.type === 'drone') && !dp.dead, 'pisar al dron lo destruye');
  [dw, d, dp] = drone(['............', '............', '............', '........R...', '.P..........', '############']);
  d.frozen = 5;
  Object.assign(dp, { x: d.x + 2, y: d.y - 50, vy: 0 });
  run(dw, 60, () => idle);
  assert(!dw.entities.some(e => e.type === 'bullet') && dp.onGround && Math.abs(dp.y + dp.h - d.y) < 1, 'congelado no dispara y se puede pisar');
  console.log('✓ dron: se destruye pisándolo; congelado no dispara y sirve de plataforma');
}

// --- Partidas guardadas ---
{
  const mem = new Map();
  globalThis.localStorage = { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) };

  assert.deepEqual(Saves.all(), [null, null, null], 'empieza con 3 ranuras vacías');
  let save = newSave();
  assert(isUnlocked(save, WORLDS, 0) && !isUnlocked(save, WORLDS, 1), 'al empezar sólo está el primer mundo');

  // Completar el 1-1 de verdad, con el resultado que entrega el juego
  const w = new World(WORLDS[0], [{ device: 'b', char: 0 }]);
  let stats = null; w.onWin = s => { stats = s; };
  const goal = w.entities.find(e => e.type === 'goal');   // el 1-1 es largo: se empieza cerca de la meta
  Object.assign(w.players[0], { x: goal.x - 4 * 32, y: goal.y });
  for (let f = 0; f < 60 * 30 && !stats; f++) w.update(1 / 60, fakeInput(f));
  assert(stats && typeof stats.time === 'number', 'el juego entrega estadísticas numéricas al ganar');
  recordClear(save, WORLDS[0].name, stats);
  assert(isUnlocked(save, WORLDS, 1) && !isUnlocked(save, WORLDS, 2), 'completar un mundo desbloquea el siguiente');

  // Repetir peor no borra el récord; repetir mejor lo mejora
  recordClear(save, WORLDS[0].name, { time: stats.time + 50, coins: 0, total: stats.total, deaths: 99 });
  assert.deepEqual(save.cleared[WORLDS[0].name], { time: stats.time, coins: stats.coins, deaths: stats.deaths, total: stats.total });
  recordClear(save, WORLDS[0].name, { time: stats.time / 2, coins: stats.total, total: stats.total, deaths: 0 });
  assert.equal(save.cleared[WORLDS[0].name].time, stats.time / 2);

  // Guardar en una ranura y cargarla
  Saves.put(1, save);
  assert.equal(Saves.get(0), null);
  assert.equal(clearedCount(Saves.get(1), WORLDS), 1, 'la partida se recupera de la ranura 2');
  assert(Saves.get(1).updated > 0);
  Saves.remove(1);
  assert.equal(Saves.get(1), null);
  console.log('✓ partidas: desbloqueo, récords y ranuras');

  // Exportar/importar: ida y vuelta, y archivos inválidos rechazados
  const back = parseSave(JSON.stringify(save));
  assert.deepEqual(back.cleared, save.cleared);
  for (const bad of ['no es json', '[]', '{"cleared": []}', '{"otro": 1}'])
    assert.throws(() => parseSave(bad), `debería rechazar: ${bad}`);
  const weird = parseSave('{"cleared": {"1-1 Primeros pasos": {"time": "<script>", "coins": 5}}, "extra": "x"}');
  assert.deepEqual(weird.cleared['1-1 Primeros pasos'], { time: 0, coins: 5, deaths: 0, total: 0 });
  assert.equal(weird.extra, undefined, 'sólo se conservan los campos conocidos');
  console.log('✓ partidas: exportar/importar archivo y rechazo de archivos inválidos');
}

// Fantasma: te persigue sólo si no lo miras
{
  const lvl = { name: 'fantasma', rows: ['....................', '....................', '....................', '.h......P...........', '####################'] };
  const w = new World(lvl, [{ device: 'b', char: 0 }]);
  const p = w.players[0], g = w.entities.find(e => e.type === 'ghost');
  p.facing = 1;   // de espaldas al fantasma
  const x0 = g.x; run(w, 60, () => idle);
  assert(g.x > x0 + 30 && !g.shy, 'de espaldas, el fantasma se acerca');
  p.facing = -1;   // lo mira
  const x1 = g.x; run(w, 60, () => idle);
  assert(g.shy && g.x === x1, 'mirándolo, el fantasma se queda quieto');
  Object.assign(p, { invuln: 0, vy: 400 });   // cae encima: no se puede pisar
  Object.assign(g, { x: p.x, y: p.y + p.h - 4 });
  w.update(1 / 60, { ctrl: () => idle });
  assert(p.dead && w.entities.includes(g), 'el fantasma no se puede pisar: hace daño');
  console.log('✓ fantasma: persigue de espaldas, se detiene si lo miras, no se puede pisar');

  // lejos, duerme donde lo pusieron; al acercarse alguien despierta y ya persigue aunque se aleje
  const far = { name: 'fantasma lejos', rows: ['.'.repeat(40), '.'.repeat(39) + 'h', '.P' + '.'.repeat(38), '#'.repeat(40)] };
  const w2 = new World(far, [{ device: 'b', char: 0 }]);
  const p2 = w2.players[0], g2 = w2.entities.find(e => e.type === 'ghost'), gx = g2.x;
  p2.facing = -1;   // de espaldas
  run(w2, 120, () => idle);
  assert(g2.x === gx && !g2.awake, 'lejos de todos, el fantasma no se mueve');
  p2.x = g2.x - 10 * 32; run(w2, 2, () => idle);
  assert(g2.awake, 'al acercarse un jugador, el fantasma despierta');
  p2.x = 32; const gx2 = g2.x; run(w2, 60, () => idle);
  assert(g2.x < gx2 - 30, 'despierto, sigue persiguiendo aunque el jugador se aleje');
  console.log('✓ fantasma: duerme hasta que alguien se acerca');
}

// Topo: asoma cuando te acercas; aplastar a su lado lo saca mareado
{
  const lvl = { name: 'topo', rows: ['......................', '......................', '......................', '......................', '..P...........m.......', '######################'] };
  const w = new World(lvl, [{ device: 'b', char: 1 }]);   // Bola: tiene aplastar
  const p = w.players[0], m = w.entities.find(e => e.type === 'mole');
  run(w, 60, () => idle);
  assert.equal(m.state, 'hidden', 'lejos, el topo sigue escondido');
  Object.assign(p, { invuln: 0 });
  w.add('iceball', m.x - 20, m.y + 10, { dir: 1 }); run(w, 10, () => idle);
  assert(!(m.frozen > 0) && w.entities.includes(m), 'escondido, los proyectiles no lo tocan');
  Object.assign(p, { x: m.x - 2.2 * 32, y: m.y - 3 * 32, vx: 0, vy: 0 });
  run(w, 2, () => idle); run(w, 1, () => ({ held: {}, pressed: { down: true } })); run(w, 30, () => idle);
  assert.equal(m.state, 'stunned', 'aplastar al lado lo saca mareado');
  assert(!p.dead, 'mareado no hace daño');
  Object.assign(p, { x: m.x + 2, y: m.y - 40, vx: 0, vy: 0, invuln: 0 }); run(w, 20, () => idle);
  assert(!w.entities.includes(m) && !p.dead, 'mareado se puede pisar');

  const w2 = new World(lvl, [{ device: 'b', char: 0 }]);
  const q = w2.players[0], m2 = w2.entities.find(e => e.type === 'mole');
  Object.assign(q, { x: m2.x - 4 * 32, invuln: 99 });
  run(w2, 10, () => idle); assert.equal(m2.state, 'warn', 'a unos bloques, la tierra tiembla antes de salir');
  run(w2, 25, () => idle); assert.equal(m2.state, 'jump', 'después del aviso, salta fuera del agujero');
  assert(m2.y < m2.home - 32 && !m2.hidden, 'en el aire está a la vista (y se le puede pisar o disparar)');
  let pick = null;
  for (let f = 0; f < 60 && !pick; f++) { run(w2, 1, () => idle); pick = w2.entities.find(e => e.type === 'pick'); }
  assert(pick && pick.vx < 0, 'desde lo alto del salto lanza un pico hacia el jugador');
  run(w2, 60, () => idle);
  assert(m2.state === 'hidden' && m2.y === m2.home, 'después cae en su agujero y se vuelve a esconder');

  // el pico hace daño
  const w3 = new World(lvl, [{ device: 'b', char: 0 }]), r = w3.players[0];
  Object.assign(r, { invuln: 0 });
  w3.add('pick', r.x + r.w / 2, r.y + r.h / 2, { vx: 0, vy: 0 }); run(w3, 1, () => idle);
  assert(r.dead, 'el pico hace daño al tocarlo');

  // en el aire se le puede pisar
  const w4 = new World(lvl, [{ device: 'b', char: 0 }]), s4 = w4.players[0], m4 = w4.entities.find(e => e.type === 'mole');
  Object.assign(s4, { x: m4.x - 4 * 32, invuln: 99 }); run(w4, 34, () => idle);
  assert.equal(m4.state, 'jump');
  Object.assign(s4, { x: m4.x + 2, y: m4.y - s4.h - 4, vx: 0, vy: 300, invuln: 0 }); run(w4, 3, () => idle);
  assert(!w4.entities.includes(m4) && !s4.dead, 'en el aire se le puede pisar');
  console.log('✓ topo: salta al acercarte y lanza un pico; en el aire se pisa; aplastar lo saca mareado');
}

// Cañón: bloque sólido que dispara hacia donde apunta; sus balas se pueden pisar
{
  const lvl = { name: 'cañón', rows: ['....................', '....................', '....................', '.P.K................', '####################'],
    rot: ['....................', '....................', '....................', '...1................', '....................'].map(r => r.replace(/\./g, '0')) };
  const w = new World(lvl, [{ device: 'b', char: 0 }]);
  assert(w.level.def(3, 3).solid, 'el cañón queda como bloque sólido');
  run(w, 70, () => idle);
  const ball = w.entities.find(e => e.type === 'cannonball');
  assert(ball && ball.vx > 0 && ball.vy === 0, 'girado a la derecha, dispara hacia la derecha');
  assert.equal(w.entities.filter(e => e.type === 'cannonball').length, 1, 'una bala por recarga');
  const p = w.players[0];
  Object.assign(p, { x: ball.x, y: ball.y - 40, vx: 0, vy: 0, invuln: 0 }); run(w, 20, () => ({ held: {}, pressed: {} }));
  assert(!p.dead && !w.entities.includes(ball), 'la bala se puede pisar');
  console.log('✓ cañón: sólido, dispara hacia donde apunta y sus balas se pueden pisar');
}

// Plataforma móvil
{
  const { createGuestWorld } = await import('../src/net/guest.js');
  const { takeSnapshot } = await import('../src/net/sync.js');
  const rotRows = (rows, marks) => rows.map((r, y) => r.replace(/./g, (c, x) => marks[`${x},${y}`] ?? '0'));

  // Horizontal: M seguidas forman una sola; va y vuelve entre paredes y lleva al jugador
  const rows = ['#................#', '#................#', '#................#', '#...MMM..........#', '#................#', '#................#', '#P...............#', '##################'];
  const w = new World({ name: 'mover', rows }, [{ device: 'b', char: 0 }]);
  const movers = w.entities.filter(e => e.type === 'mover');
  assert.equal(movers.length, 1, 'tres M seguidas forman una sola plataforma');
  const m = movers[0];
  assert.equal(m.w, 96);
  const p = w.players[0];
  Object.assign(p, { x: m.x + 30, y: m.y - p.h - 2, vx: 0, vy: 0 });
  run(w, 3, () => idle);
  assert(p.onGround && p.standOn === m.id, 'se puede parar encima');
  const off = p.x - m.x;
  let minX = Infinity, maxX = -Infinity;
  for (let f = 0; f < 60 * 13; f++) {   // ida y vuelta completa: ~12 s
    w.update(1 / 60, { ctrl: () => idle });
    minX = Math.min(minX, m.x); maxX = Math.max(maxX, m.x);
    assert(p.onGround && !p.dead && Math.abs(p.x - m.x - off) < 0.5 && Math.abs(p.y + p.h - m.y) < 0.01, `el jugador va pegado a la plataforma (frame ${f})`);
  }
  assert(Math.abs(minX - 32) < 2 && Math.abs(maxX - (17 * 32 - 96)) < 2, `recorre de pared a pared (${minX.toFixed(0)}..${maxX.toFixed(0)})`);
  console.log('✓ plataforma móvil: M seguidas forman una, va y vuelve entre paredes y lleva al jugador');

  // Vertical (girada hacia arriba): sube hasta dejar una fila libre bajo el techo y baja hasta apoyarse en el suelo
  const vrows = ['##########', '..........', '..........', '..........', '..........', '....M.....', '..........', '.P........', '##########'];
  const wv = new World({ name: 'ascensor', rows: vrows, rot: rotRows(vrows, { '4,5': '3' }) }, [{ device: 'b', char: 0 }]);
  const mv = wv.entities.find(e => e.type === 'mover'), q = wv.players[0];
  Object.assign(q, { x: mv.x + 5, y: mv.y - q.h - 2, vx: 0, vy: 0 });
  let top = Infinity, bottom = -Infinity;
  for (let f = 0; f < 60 * 10; f++) {
    wv.update(1 / 60, { ctrl: () => idle });
    top = Math.min(top, mv.y); bottom = Math.max(bottom, mv.y);
    if (f > 5) assert(q.onGround && !q.dead && q.standOn === mv.id, `el ascensor lleva al jugador (frame ${f})`);
  }
  assert(Math.abs(top - 2 * 32) < 2 && Math.abs(bottom - (8 * 32 - 12)) < 2, `recorrido vertical ${top.toFixed(0)}..${bottom.toFixed(0)}`);
  console.log('✓ plataforma móvil vertical: sube y baja llevando al jugador');

  // En línea: el invitado la calcula con su reloj y se queda parado encima aunque la foto llegue tarde
  const roster = [{ slot: 0, owner: 'h', char: 0, device: 'k' }, { slot: 1, owner: 'g', char: 0, device: 'b' }];
  const host = new World({ name: 'mover', rows }, roster.map(r => ({ ...r, remote: r.owner === 'g' })));
  const session = { roster, isMine: r => r.owner === 'g', sendState() {}, net: { toHost() {} } };
  const g = createGuestWorld(session, { name: 'mover', rows });
  const gw = g.world, gp = gw.players[1];
  const queue = [];
  Object.assign(gp, { x: m.ox + 30, y: m.oy - gp.h - 2, vx: 0, vy: 0 });
  for (let f = 0; f < 60 * 6; f++) {
    host.update(1 / 60, { ctrl: () => idle });
    if (f % 2 === 0) queue.push(takeSnapshot(host));
    if (queue.length > 3) g.snap(queue.shift());   // ~100 ms de retraso
    g.step(1 / 60, { ctrl: () => idle });
    if (f > 10) {
      const gm = gw.entities.find(e => e.type === 'mover');
      assert(gp.onGround && !gp.dead && Math.abs(gp.y + gp.h - gm.y) < 0.01, `el invitado sigue encima (frame ${f})`);
    }
  }
  const hm = host.entities.find(e => e.type === 'mover'), gm = gw.entities.find(e => e.type === 'mover');
  assert(Math.abs(hm.x - gm.x) < 12, `el invitado ve la plataforma cerca de donde la tiene el anfitrión (${Math.abs(hm.x - gm.x).toFixed(1)} px)`);
  console.log(`✓ plataforma móvil en línea: el invitado va encima (desfase con el anfitrión ${Math.abs(hm.x - gm.x).toFixed(1)} px)`);
}
