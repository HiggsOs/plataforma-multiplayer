// Foto del mundo que el anfitrión envía a los invitados (~30 por segundo) y cómo aplicarla.
const PF = ['x', 'y', 'vx', 'vy', 'facing', 'squash', 'dead', 'invuln', 'power', 'gdir', 'onGround', 'gliding', 'dashing', 'pounding'];
const num = v => typeof v === 'number' ? Math.round(v * 10) / 10 : v;

// Copia plana de una entidad: números redondeados y sin referencias a jugadores (owner, target)
function flat(e) {
  const o = {};
  for (const k in e) { const v = e[k]; if (!(v && typeof v === 'object' && v.kind === 'player')) o[k] = num(v); }
  return o;
}

export function takeSnapshot(w) {
  return {
    k: 'snap',
    ts: Math.round(w.t * 1000) / 1000,   // hora del anfitrión: para interpolar según cuándo se envió
    p: w.players.map(p => PF.map(f => num(p[f]))),
    e: w.entities.map(flat),
    cr: [...w.crumbles.values()].map(c => [c.tx, c.ty, c.broken ? 1 : 0]),
    th: [...w.thaws.values()].map(c => [c.tx, c.ty, num(c.t)]),   // ácido congelado
    sw: w.colorOn ? 1 : 0,                                         // interruptor de colores
    s: [w.coins, num(w.time), w.deaths, w.state, w.msg && w.t < w.msg.until ? w.msg.text : null, num(w.camera.shake), w.spawn.x, w.spawn.y],
    fx: w.fx?.splice(0) ?? [],
  };
}

// own: personajes que simula esta máquina (predicción local); para ellos se ignora la foto del anfitrión
export function applySnapshot(w, s, own = new Set()) {
  s.p.forEach((vals, i) => { const p = w.players[i]; if (p && !own.has(i)) PF.forEach((f, j) => { p[f] = vals[j]; }); });
  w.entities = s.e;

  // Bloques frágiles: romper los rotos y restaurar los que volvieron
  const now = new Map(s.cr.map(([tx, ty, b]) => [tx + ',' + ty, { tx, ty, broken: !!b }]));
  const original = (tx, ty) => w.data.rows[ty]?.[tx] ?? '.';
  for (const [k, c] of w.crumbles) if (!now.get(k)?.broken) w.level.set(c.tx, c.ty, original(c.tx, c.ty));
  for (const c of now.values()) if (c.broken) w.level.set(c.tx, c.ty, '.');
  w.crumbles = now;

  // Ácido congelado: derretir el que ya no está y congelar el nuevo
  const th = new Map((s.th ?? []).map(([tx, ty, t]) => [tx + ',' + ty, { tx, ty, t }]));
  for (const [k, c] of w.thaws) if (!th.has(k)) w.level.set(c.tx, c.ty, 'a');
  for (const c of th.values()) w.level.set(c.tx, c.ty, 'ä');
  w.thaws = th;
  w.colorOn = !!s.sw;   // los bloques los pone applyColors en cada paso del invitado

  const [coins, time, deaths, state, msg, shake, sx, sy] = s.s;
  w.spawn = { x: sx, y: sy };   // el checkpoint lo activa el anfitrión
  if (state === 'won' && w.state !== 'won') w.wonAt = w.t;
  Object.assign(w, { coins, time, deaths, state });
  if (msg) w.msg = { text: msg, until: w.t + 0.2 };
  w.camera.shake = Math.max(w.camera.shake, shake);
  for (const f of s.fx) w.burst(...f);
}
