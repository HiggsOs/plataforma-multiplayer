// Prueba en línea de punta a punta: servidor real (en este proceso, puerto temporal) + 2-3 jugadores por WebSocket.
import assert from 'node:assert/strict';
import { server, wss } from '../server.js';
import { connect } from '../src/net/net.js';
import { RoomSession } from '../src/net/session.js';
import { World } from '../src/game/world.js';
import { createGuestWorld } from '../src/net/guest.js';

await new Promise(r => server.listen(0, '127.0.0.1', r));
const base = `127.0.0.1:${server.address().port}`;
const url = `ws://${base}/ws`;
const next = (net, t) => new Promise(r => { const off = net.on(t, m => { off(); r(m); }); });
const tick = (ms = 30) => new Promise(r => setTimeout(r, ms));

try {
  // --- Archivos: sólo se sirve el juego ---
  const get = async p => (await fetch(`http://${base}${p}`)).status;
  assert.equal(await get('/'), 200);
  assert.equal(await get('/src/main.js'), 200);
  for (const p of ['/manifest.webmanifest', '/sw.js', '/icons/icon-192.png', '/icons/icon-512.png']) assert.equal(await get(p), 200, `app instalable: ${p}`);
  assert.equal((await fetch(`http://${base}/manifest.webmanifest`)).headers.get('content-type'), 'application/manifest+json');
  for (const p of ['/server.js', '/package.json', '/scripts/make-icons.js', '/icons/../server.js', '/node_modules/ws/package.json', '/src/../server.js', '/%2e%2e/server.js', '/.git/config'])
    assert.equal(await get(p), 404, `no debería servir ${p}`);
  // App instalable: el manifest es válido y sus íconos existen con el tamaño que dice
  const man = await (await fetch(`http://${base}/manifest.webmanifest`)).json();
  assert(man.name && man.short_name && man.start_url && ['standalone', 'fullscreen'].includes(man.display));
  for (const size of ['192x192', '512x512']) assert(man.icons.some(i => i.sizes === size), `falta ícono ${size}`);
  for (const i of man.icons) {
    const png = Buffer.from(await (await fetch(`http://${base}/${i.src}`)).arrayBuffer());
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, i.sizes, `${i.src} mide lo que dice el manifest`);
  }
  console.log('✓ servidor: sólo sirve los archivos del juego (y los de la app instalable)');

  // --- Salas privadas y públicas ---
  const host = await connect(url), guest = await connect(url), other = await connect(url);
  host.send({ t: 'hello', name: 'Ana' }); guest.send({ t: 'hello', name: 'Beto' });
  host.send({ t: 'create', isPublic: false });
  const priv = await next(host, 'created');
  assert.match(priv.code, /^[A-HJ-NP-Z2-9]{5}$/);
  other.send({ t: 'list' });
  assert(!(await next(other, 'rooms')).rooms.some(r => r.code === priv.code), 'una sala privada no aparece en la lista');
  other.send({ t: 'join', code: 'ZZZZZ' });
  assert.match((await next(other, 'error')).msg, /No existe/);
  console.log('✓ sala privada: no se lista y un código falso falla');

  const pubHost = await connect(url);
  pubHost.send({ t: 'create', isPublic: true });
  const pub = await next(pubHost, 'created');
  other.send({ t: 'list' });
  assert((await next(other, 'rooms')).rooms.some(r => r.code === pub.code), 'una sala pública aparece en la lista');
  pubHost.close();
  await tick(100);
  other.send({ t: 'list' });
  assert(!(await next(other, 'rooms')).rooms.some(r => r.code === pub.code), 'al irse el anfitrión, la sala desaparece');
  console.log('✓ sala pública: aparece en la lista y desaparece al cerrarse');

  // --- Partida: el anfitrión simula, el invitado controla a su jugador ---
  let guestHeld = {};
  const fakeApp = held => ({ input: { ctrl: () => ({ held: held(), pressed: {} }), keyPressed: () => false }, go() {} });
  const hs = new RoomSession(fakeApp(() => ({})), host, { code: priv.code, isHost: true, playerName: 'Ana' });
  guest.send({ t: 'join', code: priv.code.toLowerCase() });   // el código no distingue mayúsculas
  await next(guest, 'joined');
  const gs = new RoomSession(fakeApp(() => guestHeld), guest, { code: priv.code, isHost: false, playerName: 'Beto' });
  hs.setMine([{ device: 'kbL', char: 0 }]);
  await tick(); gs.setMine([{ device: 'kbR', char: 2 }]);
  await tick(100);
  assert.deepEqual(hs.roster.map(r => [r.name, r.char]), [['Ana', 0], ['Beto', 2]], 'el anfitrión arma la lista con los dos');
  assert.deepEqual(gs.roster.map(r => r.name), ['Ana', 'Beto'], 'el invitado recibe la lista');
  console.log('✓ sala: la lista de jugadores se comparte');
  // El servidor avisa quiénes están (para la conexión directa) y reenvía a un miembro puntual
  assert.deepEqual(guest.members.sort(), [host.id, guest.id].sort(), 'el invitado sabe quiénes están en la sala');
  assert.equal(guest.hostId, host.id, 'y quién es el anfitrión');
  const gotRtc = new Promise(r => host.onMsg('ping', (d, from, isHost) => r({ from, isHost })));
  guest.to(host.id, { k: 'ping' });
  assert.deepEqual(await gotRtc, { from: guest.id, isHost: false }, 'un invitado puede mandarle a un miembro puntual (marcado como no anfitrión)');
  console.log('✓ sala: lista de miembros y reenvío a un miembro (para presentar la conexión directa)');

  let started = null; gs.ui.start = d => { started = d; };
  const arena = { name: 'prueba', rows: ['............................................', '............................................', '..P..F........z.......................z.....', '############################################'] };
  const opts = hs.startAsHost([arena], 0);
  await tick(100);
  assert(started && started.levels[0].name === 'prueba', 'el invitado recibe la orden de empezar');
  other.send({ t: 'join', code: priv.code });
  assert.match((await next(other, 'error')).msg, /jugando/, 'no se puede entrar a una sala en plena partida');

  // Latencia simulada: 80 ms en cada sentido (160 ms ida y vuelta)
  const LAG = 80;
  for (const n of [host, guest]) { const send = n.send; n.send = m => setTimeout(() => send(m), LAG); }

  const hw = new World(opts.levels[0], opts.players); opts.onLoad(0, hw);
  const g = createGuestWorld(gs, started.levels[0]);
  gs.ui.snap = g.snap; gs.ui.patch = g.patch;
  const mineG = g.world.players[1], hostCopy = hw.players[1];
  const stepBoth = () => {
    g.step(1 / 60, { ctrl: () => ({ held: guestHeld, pressed: {} }) });
    opts.input.step(); hw.update(1 / 60, opts.input); opts.afterTick(hw);
  };

  // 1) Sin retraso: el personaje del invitado responde en el mismo paso en que aprieta
  guestHeld = { right: true };
  const gx0 = mineG.x, hx0 = hostCopy.x;
  stepBoth();
  assert(mineG.vx > 0 && mineG.x > gx0, 'el invitado se mueve en el mismo paso, sin esperar al anfitrión');
  assert.equal(hostCopy.x, hx0, '(el anfitrión todavía no se enteró: hay 80 ms de latencia)');
  console.log('✓ predicción: el invitado se mueve al instante aunque haya 160 ms de ida y vuelta');

  // 2) Recorre el nivel: toma el poder, pierde el poder en la primera sierra y muere en la segunda
  let gotPower = false, lostPower = false;
  for (let f = 0; f < 60 * 6 && !mineG.dead; f++) {
    stepBoth(); await tick(16);
    if (mineG.power === 'fire') gotPower = true;
    if (gotPower && !mineG.power) lostPower = true;
  }
  assert(gotPower, 'el poder que toma el invitado (lo decide el anfitrión) le llega a su máquina');
  assert(lostPower, 'la primera sierra le quita el poder en vez de matarlo');
  assert(mineG.dead, 'la segunda sierra lo mata (golpe decidido por el anfitrión, aplicado en el invitado)');
  for (let f = 0; f < 20; f++) { stepBoth(); await tick(16); }
  assert.equal(hw.deaths, 1, 'la muerte se cuenta una sola vez');
  console.log('✓ predicción: poderes, golpes y muertes que decide el anfitrión llegan al invitado');

  // 3) Reaparece y las dos máquinas vuelven a coincidir
  guestHeld = {};
  for (let f = 0; f < 90; f++) { stepBoth(); await tick(16); }
  assert(!mineG.dead && !hostCopy.dead, 'reaparece en las dos máquinas');
  assert(Math.abs(mineG.x - hostCopy.x) < 1 && Math.abs(mineG.y - hostCopy.y) < 1, 'el anfitrión ve al invitado donde está');
  assert(Math.abs(g.world.players[0].x - hw.players[0].x) < 1, 'el invitado ve al anfitrión donde está');
  console.log('✓ predicción: las dos máquinas coinciden al quedarse quietos');

  // 4) Disparar: el invitado aprieta PODER y el anfitrión crea la bola de fuego para todos
  mineG.power = 'fire';
  for (let f = 0; f < 15; f++) { stepBoth(); await tick(16); }   // el anfitrión se entera de que tiene fuego
  g.step(1 / 60, { ctrl: () => ({ held: {}, pressed: { power: true } }) });
  let shot = null;
  for (let f = 0; f < 20 && !shot; f++) { stepBoth(); await tick(16); shot = hw.entities.find(e => e.type === 'fireball'); }
  assert(shot && shot.owner === hostCopy, 'el anfitrión crea el disparo del invitado');
  for (let f = 0; f < 10; f++) { stepBoth(); await tick(16); }
  assert(g.world.entities.some(e => e.type === 'fireball'), 'y el invitado lo ve en su pantalla');
  console.log('✓ predicción: el invitado dispara su poder y todos ven el proyectil');

  // Un invitado no puede mover jugadores ajenos
  const hostP = hw.players[0], before = hostP.x;
  guest.toHost({ k: 'me', slot: 0, s: [before + 500, 0, 0, 0, 1, 1, false, 0, null, 1, true, false, false, false, 0, 0] });
  await tick(200); opts.input.step();
  assert.equal(hostP.x, before, 'ignorado: el invitado no puede mover al jugador del anfitrión');
  console.log('✓ partida: un invitado no puede controlar jugadores ajenos');

  let closed = null; gs.ui.closed = m => { closed = m; };
  host.close();
  await tick(150);
  assert.match(closed ?? '', /cerró la sala/, 'si el anfitrión se va, el invitado se entera');
  console.log('✓ si el anfitrión se va, la sala se cierra para todos');
  guest.close(); other.close();
} finally {
  for (const c of wss.clients) c.terminate();
  wss.close(); server.close();
}
