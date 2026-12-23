// Servidor de PMaker: sirve el juego y gestiona las salas en línea por WebSocket.
//   node server.js            (puerto 8000, o la variable PORT)
// Las salas sólo reenvían mensajes: el anfitrión simula la partida y los demás envían sus controles.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +process.env.PORT || 8000;
const MAX_PER_ROOM = 4;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json',
  '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp' };
const FILES = new Set(['index.html', 'style.css', 'manifest.webmanifest', 'sw.js',
  'node_modules/three/build/three.module.js', 'node_modules/three/build/three.core.js']);

// --- Archivos estáticos: sólo el juego (index.html, style.css, src/, íconos y lo de la app instalable) ---
export const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const rel = p === '/' ? 'index.html' : p.slice(1);
  const allowed = FILES.has(rel) || ((rel.startsWith('src/') || rel.startsWith('icons/')) && !rel.includes('..'));
  const file = path.join(ROOT, rel);
  if (!allowed || !file.startsWith(ROOT + path.sep) || !MIME[path.extname(file)]) return res.writeHead(404).end('No encontrado');
  try { res.writeHead(200, { 'content-type': MIME[path.extname(file)], 'cache-control': 'no-cache' }).end(await readFile(file)); }
  catch { res.writeHead(404).end('No encontrado'); }
});

// --- Salas ---
const rooms = new Map();          // código -> { code, name, isPublic, host, members: Set, playing }
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';   // sin 0/O ni 1/I para que se pueda dictar
const newCode = () => { let c; do c = Array.from({ length: 5 }, () => CODE_CHARS[Math.random() * CODE_CHARS.length | 0]).join(''); while (rooms.has(c)); return c; };
const clean = (s, n = 20) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n);
const send = (c, m) => c.ws.readyState === 1 && c.ws.send(JSON.stringify(m));
let nextId = 1;

// Quiénes están en la sala: cada cliente lo usa para conectarse directo con los demás (WebRTC)
const members = room => { const m = { t: 'members', host: room.host.id, ids: [...room.members].map(o => o.id) }; for (const o of room.members) send(o, m); };

function leave(c) {
  const room = c.room;
  if (!room) return;
  c.room = null;
  room.members.delete(c);
  if (room.host === c) {                       // si el anfitrión se va, la sala se cierra
    for (const m of room.members) { m.room = null; send(m, { t: 'closed' }); }
    rooms.delete(room.code);
  } else { send(room.host, { t: 'peer-leave', id: c.id }); members(room); }
}

const HANDLERS = {
  hello(c, m) { c.name = clean(m.name) || `Jugador ${c.id}`; },
  create(c, m) {
    leave(c);
    const room = { code: newCode(), name: clean(m.roomName, 30) || `Sala de ${c.name}`, isPublic: !!m.isPublic, host: c, members: new Set([c]), playing: false };
    rooms.set(room.code, room); c.room = room;
    send(c, { t: 'created', code: room.code, name: room.name, isPublic: room.isPublic });
    members(room);
  },
  join(c, m) {
    const room = rooms.get(clean(m.code, 5).toUpperCase());
    if (!room) return send(c, { t: 'error', msg: 'No existe una sala con ese código' });
    if (room.playing) return send(c, { t: 'error', msg: 'Esa sala ya está jugando; espera a que vuelvan a la sala' });
    if (room.members.size >= MAX_PER_ROOM) return send(c, { t: 'error', msg: 'La sala está llena' });
    leave(c);
    room.members.add(c); c.room = room;
    send(c, { t: 'joined', code: room.code, name: room.name, isPublic: room.isPublic, host: room.host.id });
    send(room.host, { t: 'peer-join', id: c.id, name: c.name });
    members(room);
  },
  list(c) {
    send(c, { t: 'rooms', rooms: [...rooms.values()].filter(r => r.isPublic && !r.playing && r.members.size < MAX_PER_ROOM)
      .map(r => ({ code: r.code, name: r.name, players: r.members.size, max: MAX_PER_ROOM })) });
  },
  leave(c) { leave(c); },
  state(c, m) { if (c.room?.host === c) c.room.playing = !!m.playing; },
  // Reenvío dentro de la sala: a todos (to: 'all'), a uno (to: id) o, sin destino, al anfitrión.
  // `host` dice si lo mandó el anfitrión: los clientes sólo aceptan órdenes (fotos, lista, efectos) de él.
  relay(c, m) {
    const room = c.room;
    if (!room) return;
    const msg = { t: 'relay', from: c.id, host: room.host === c, data: m.data };
    const to = m.to ?? room.host.id;
    for (const o of room.members) if (o !== c && (to === 'all' || to === o.id)) send(o, msg);
  },
};

export const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 256 * 1024 });
wss.on('connection', ws => {
  const c = ws.client = { ws, id: nextId++, name: '', room: null, alive: true };
  c.name = `Jugador ${c.id}`;
  ws.on('pong', () => { c.alive = true; });
  ws.on('message', raw => {
    let m; try { m = JSON.parse(raw); } catch { return; }
    HANDLERS[m?.t]?.(c, m);
  });
  ws.on('close', () => leave(c));
  send(c, { t: 'welcome', id: c.id });
});
// Detecta conexiones muertas (por ejemplo, un celular que perdió la señal)
const heartbeat = setInterval(() => wss.clients.forEach(ws => {
  if (!ws.client.alive) return ws.terminate();
  ws.client.alive = false; ws.ping();
}), 15000);
wss.on('close', () => clearInterval(heartbeat));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, () => console.log(`PMaker en http://localhost:${PORT}  (comparte tu IP de red local con tus compañeros)`));
  // Apagado limpio (docker stop, despliegues): avisa a los clientes cerrando sus conexiones
  for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
    for (const ws of wss.clients) ws.close(1001, 'Servidor reiniciando');
    wss.close(); server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 3000).unref();
  });
}
