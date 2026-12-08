// Habilidades = componentes (patrón Strategy). Un personaje es sólo una lista de habilidades + stats.
// Cada habilidad puede tener: update(p, ctrl, world, dt) antes de mover, y land(p, world) al aterrizar.
// El orden de este objeto es el orden de ejecución.
import { touchingWall } from './physics.js';

// Margen para saltar justo después de salir de un borde (en segundos). 0 = desactivado.
export const COYOTE_TIME = 0.05;

const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
const G = p => p.gdir ?? 1;   // sentido de la gravedad: todas las velocidades verticales se multiplican por esto
const consumeJump = p => { p.usedJump = true; if (p.ab.jump) p.ab.jump.buffer = 0; };

export const ABILITIES = {
  run: { label: 'Correr', update(p, c, w, dt) {
    if (p.lockT > 0 || p.pounding) return;
    const dir = (c.held.right ? 1 : 0) - (c.held.left ? 1 : 0);
    const grip = p.onGround ? (p.ground?.friction ?? 1) : 0.65;
    p.vx = approach(p.vx, dir * p.char.speed, (dir ? 2400 : 2000) * grip * dt);
    if (dir) p.facing = dir;
  } },

  jump: { label: 'Saltar', update(p, c, w, dt) {
    const s = p.ab.jump ??= { coyote: 0, buffer: 0 };
    s.coyote = p.onGround ? COYOTE_TIME : s.coyote - dt;
    s.buffer = c.pressed.jump ? 0.12 : s.buffer - dt;    // jump buffer
    if (s.buffer > 0 && s.coyote > 0) {
      p.vy = -p.char.jump * G(p); p.jumping = true; s.coyote = 0; consumeJump(p);
    }
    if (p.jumping && p.vy * G(p) < 0 && !c.held.jump) { p.vy *= 0.45; p.jumping = false; } // altura variable
    if (p.vy * G(p) >= 0) p.jumping = false;
  } },

  wallJump: { label: 'Salto de pared', update(p, c, w) {
    p.wallSliding = false;
    if (p.onGround) return;
    const dir = touchingWall(p, w.level, -1) ? -1 : touchingWall(p, w.level, 1) ? 1 : 0;
    if (!dir) return;
    if ((dir < 0 ? c.held.left : c.held.right) && p.vy * G(p) > 0) { p.fallCap = 140; p.wallSliding = true; }
    if (p.ab.jump?.buffer > 0 && !p.usedJump) {
      p.vy = -p.char.jump * 0.92 * G(p); p.vx = -dir * p.char.speed * 1.15;
      p.lockT = 0.14; p.facing = -dir; p.jumping = true; consumeJump(p);
    }
  } },

  doubleJump: { label: 'Doble salto', update(p, c, w) {
    const s = p.ab.doubleJump ??= { left: 1 };
    if (p.onGround || p.wallSliding) s.left = 1;
    else if (c.pressed.jump && !p.usedJump && s.left > 0) {
      s.left--; p.vy = -p.char.jump * 0.9 * G(p); p.jumping = true; consumeJump(p);
      w.burst(p.x + p.w / 2, p.y + p.h, p.color, 6);
    }
  } },

  glide: { label: 'Planear (mantén saltar)', update(p, c) {
    if (!p.onGround && c.held.jump && p.vy * G(p) > 0) { p.fallCap = 110; p.gliding = true; }
  } },

  dash: { label: 'Dash (rompe enemigos)', update(p, c, w, dt) {
    const s = p.ab.dash ??= { t: 0, cd: 0, ready: true, dir: 1, air: false };
    s.cd -= dt;
    if (p.onGround && s.t <= 0) s.ready = true;
    if (c.pressed.dash && s.ready && s.cd <= 0) {
      Object.assign(s, { t: 0.15, cd: 0.3, ready: false, air: !p.onGround, dir: c.held.right ? 1 : c.held.left ? -1 : p.facing });
      w.burst(p.x + p.w / 2, p.y + p.h / 2, '#fff', 5);
    }
    if (s.t > 0) {
      s.t -= dt; p.vx = s.dir * 700; p.dashing = true; p.lockT = Math.max(p.lockT, 0.05);
      if (s.air) { p.vy = 0; p.noGravity = true; }
    }
  } },

  groundPound: { label: 'Aplastar (↓ en el aire)', update(p, c) {
    if (!p.onGround && c.pressed.down && !p.pounding) { p.pounding = true; p.vy = 1000 * G(p); }
    if (p.pounding) { p.vx = 0; p.fallCap = 1000; }
  }, land(p, w) {
    if (!p.pounding) return;
    p.pounding = false; w.camera.shake = 6; w.burst(p.x + p.w / 2, p.y + p.h, '#ddd', 10);
  } },
};

const ORDER = Object.keys(ABILITIES);
export const sortAbilities = list => [...new Set(list)].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
// Habilidad extra de orbe: una sola a la vez, encima de las propias del personaje.
// Devuelve la habilidad que reemplazó (o null), o false si no se tomó.
export function setOrbAbility(p, name) {
  if (p.char.abilities.includes(name) || p.orb === name) return false;   // ya la tiene: no gasta el orbe
  const old = p.orb ?? null;
  if (old) delete p.ab[old];
  p.orb = name;
  p.abilities = sortAbilities([...p.char.abilities, name]);
  return old;
}
