// Física AABB contra la grilla, resolviendo eje X y luego eje Y.
import { T } from './tiles.js';

const EPS = 0.001;
const ON_BODY = { solid: true };   // "suelo" cuando estás parado sobre otro jugador

export const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Cara de un tile según su rotación (0-3, horaria). Una plataforma atravesable sólo es sólida en esa cara;
// un resorte sólo impulsa desde esa cara.
export const FACES = ['top', 'right', 'bottom', 'left'];
const faceOf = (L, tx, ty) => FACES[L.rot(tx, ty)];

// b: {x,y,w,h,vx,vy,gravity,maxFall, gdir?, fallCap?, noGravity?, dropping?}
//   gdir: 1 = gravedad normal (cae hacia abajo), -1 = invertida (cae hacia el techo)
// platforms: cuerpos sobre los que se puede parar (otros jugadores, enemigos congelados)
// Los tiles pueden reaccionar: onStand(world, tx, ty, b) al pararse encima, onHit(world, tx, ty, b, cara) al chocar.
export function moveBody(b, world, dt, platforms) {
  const L = world.level, g = b.gdir ?? 1, cap = b.fallCap ?? b.maxFall;
  if (!b.noGravity) b.vy = g > 0 ? Math.min(b.vy + b.gravity * dt, cap) : Math.max(b.vy - b.gravity * dt, -cap);
  const hits = [];

  // Eje X
  b.hitWall = 0;
  const prevLeft = b.x, prevRight = b.x + b.w;
  b.x += b.vx * dt;
  const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - EPS) / T);
  if (b.vx !== 0) {
    const dir = Math.sign(b.vx), side = dir > 0 ? 'left' : 'right';   // cara del tile contra la que choca
    const tx = Math.floor((dir > 0 ? b.x + b.w - EPS : b.x) / T);
    for (let ty = y0; ty <= y1; ty++) {
      const d = L.def(tx, ty);
      const oneway = d.oneway && faceOf(L, tx, ty) === side && (dir > 0 ? prevRight <= tx * T + EPS : prevLeft >= (tx + 1) * T - EPS);
      if (!d.solid && !oneway) continue;
      b.x = dir > 0 ? tx * T - b.w : (tx + 1) * T;
      b.vx = 0; b.hitWall = dir; hits.push([tx, ty, side]); break;
    }
  }

  // Eje Y. "pies" = el lado hacia donde tira la gravedad (abajo normal, arriba invertida)
  const prevBottom = b.y + b.h, prevTop = b.y;
  b.y += b.vy * dt;
  b.onGround = false; b.ground = null; b.standOn = null;   // standOn: id de la entidad-plataforma bajo los pies
  const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - EPS) / T);
  let at = null;
  if (b.vy > 0) {                       // bajando: choca con la cara de arriba de los tiles
    const ty = Math.floor((b.y + b.h - EPS) / T), top = ty * T;
    for (let tx = x0; tx <= x1; tx++) {
      const d = L.def(tx, ty);
      const oneway = d.oneway && faceOf(L, tx, ty) === 'top' && prevBottom <= top + EPS && !(g > 0 && b.dropping);
      if (!d.solid && !oneway) continue;
      if (g > 0) { land(b, top - b.h, d); at = [tx, ty]; } else { b.y = top - b.h; b.vy = 0; }   // invertido: golpe de cabeza
      hits.push([tx, ty, 'top']); break;
    }
    if (g > 0 && !b.onGround && platforms) for (const q of platforms) {
      if (q !== b && !q.dead && b.x < q.x + q.w && b.x + b.w > q.x && prevBottom <= q.y + EPS && b.y + b.h >= q.y) { land(b, q.y - b.h, ON_BODY); b.standOn = q.id ?? null; break; }
    }
  } else if (b.vy < 0) {                // subiendo: choca con la cara de abajo de los tiles
    const ty = Math.floor(b.y / T), bottom = (ty + 1) * T;
    for (let tx = x0; tx <= x1; tx++) {
      const d = L.def(tx, ty);
      const oneway = d.oneway && faceOf(L, tx, ty) === 'bottom' && prevTop >= bottom - EPS && !(g < 0 && b.dropping);
      if (!d.solid && !oneway) continue;
      if (g < 0) { land(b, bottom, d); at = [tx, ty]; } else { b.y = bottom; b.vy = 0; }
      hits.push([tx, ty, 'bottom']); break;
    }
    if (g < 0 && !b.onGround && platforms) for (const q of platforms) {
      if (q !== b && !q.dead && b.x < q.x + q.w && b.x + b.w > q.x && prevTop >= q.y + q.h - EPS && b.y <= q.y + q.h) { land(b, q.y + q.h, ON_BODY); b.standOn = q.id ?? null; break; }
    }
  }
  if (at) b.ground.onStand?.(world, at[0], at[1], b);
  if (b.onGround && b.ground?.conveyor) nudge(b, L, b.ground.conveyor * dt, 0);   // cinta transportadora: arrastra a quien está encima
  for (const [tx, ty, side] of hits) L.def(tx, ty).onHit?.(world, tx, ty, b, side);
}

// Desplaza un cuerpo (dx, dy) sin meterlo en bloques sólidos: lo usa la plataforma móvil para llevar a quien va encima
export function nudge(b, L, dx, dy) {
  if (dx) {
    b.x += dx;
    const tx = Math.floor((dx > 0 ? b.x + b.w - EPS : b.x) / T);
    for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - EPS) / T); ty++)
      if (L.def(tx, ty).solid) { b.x = dx > 0 ? tx * T - b.w : (tx + 1) * T; break; }
  }
  if (dy) {
    b.y += dy;
    const ty = Math.floor((dy > 0 ? b.y + b.h - EPS : b.y) / T);
    for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + b.w - EPS) / T); tx++)
      if (L.def(tx, ty).solid) { b.y = dy > 0 ? ty * T - b.h : (ty + 1) * T; break; }
  }
}

function land(b, y, def) { b.y = y; b.vy = 0; b.onGround = true; b.ground = def; }

// Gira un rectángulo [x,y,w,h] dentro de un tile, r cuartos de vuelta en sentido horario
export function rotateRect([x, y, w, h], r) {
  for (let i = 0; i < r; i++) [x, y, w, h] = [T - y - h, x, h, w];
  return [x, y, w, h];
}

export function touchingWall(b, L, dir) {
  const tx = Math.floor((dir > 0 ? b.x + b.w + 1 : b.x - 1) / T);
  for (let ty = Math.floor((b.y + 2) / T); ty <= Math.floor((b.y + b.h - 2) / T); ty++) if (L.def(tx, ty).solid) return true;
  return false;
}

export function hitsHazard(b, L) {
  for (let ty = Math.floor(b.y / T); ty <= Math.floor((b.y + b.h - EPS) / T); ty++)
    for (let tx = Math.floor(b.x / T); tx <= Math.floor((b.x + b.w - EPS) / T); tx++) {
      const d = L.def(tx, ty);
      if (!d.hurt) continue;
      const [hx, hy, hw, hh] = rotateRect(d.hitbox ?? [0, 0, T, T], L.rot(tx, ty));
      if (overlap(b, { x: tx * T + hx, y: ty * T + hy, w: hw, h: hh })) return d;   // el tile que hace daño (deadly, bounce...)
    }
  return null;
}

