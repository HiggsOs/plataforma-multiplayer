// Personajes = datos (stats + lista de habilidades). Agregar uno nuevo = agregar un objeto.
import { ABILITIES, sortAbilities } from './abilities.js';
import { moveBody, hitsHazard } from './physics.js';
import { T } from './tiles.js';
import { updatePower } from './powers.js';

export const CHARACTERS = [
  { name: 'Cubo', shape: 'square', speed: 270, jump: 750, abilities: ['run', 'jump', 'wallJump', 'dash'] },
  { name: 'Bola', shape: 'circle', speed: 250, jump: 730, abilities: ['run', 'jump', 'doubleJump', 'groundPound'] },
  { name: 'Pico', shape: 'triangle', speed: 330, jump: 705, abilities: ['run', 'jump', 'wallJump'] },
  { name: 'Gema', shape: 'diamond', speed: 260, jump: 730, abilities: ['run', 'jump', 'glide', 'dash'] },
];
// Gravedad más baja = salto más lento y flotante. Al cambiarla, ajusta los 'jump' para mantener la altura (altura = jump² / 2·gravedad).
export const GRAVITY = 2000, MAX_FALL = 900;
export const PLAYER_COLORS = ['#ff6b6b', '#4dabf7', '#51cf66', '#fcc419'];

export function createPlayer(slot, charIndex, device) {
  const char = CHARACTERS[charIndex];
  return {
    kind: 'player', slot, device, char, color: PLAYER_COLORS[slot],
    x: 0, y: 0, w: 22, h: 26, vx: 0, vy: 0, gravity: GRAVITY, maxFall: MAX_FALL, power: null,
    facing: 1, squash: 1, abilities: sortAbilities(char.abilities), ab: {},
    lockT: 0, invuln: 0, dead: false,
  };
}

export function updatePlayer(p, c, w, dt) {
  if (p.dead) { if ((p.respawnT -= dt) <= 0) w.place(p); return; }
  Object.assign(p, { usedJump: false, fallCap: null, noGravity: false, dashing: false, gliding: false, dropping: !!c.held.down });
  p.lockT -= dt; p.invuln -= dt;
  p.prevBottom = p.y + p.h; p.prevTop = p.y;
  updatePower(p, c, w, dt, GRAVITY, MAX_FALL);

  for (const a of p.abilities) ABILITIES[a].update?.(p, c, w, dt);
  w.blow?.(p, dt);   // ventiladores
  moveBody(p, w, dt, w.platforms);

  if (p.onGround && !p.wasGround) {
    p.squash = 0.7;
    for (const a of p.abilities) ABILITIES[a].land?.(p, w);
  }
  p.wasGround = p.onGround;
  p.squash += (1 - p.squash) * Math.min(1, dt * 12);

  if (p.gdir > 0 ? p.y > w.level.h * T + 64 : p.y + p.h < -64) w.hurt(p, true);   // cayó fuera del mundo (abajo, o arriba si está invertido)
  else {
    const hz = hitsHazard(p, w.level);
    if (!hz) return;
    w.hurt(p, !!hz.deadly);   // deadly (lava): mata aunque tengas poder
    if (hz.bounce && !p.dead) Object.assign(p, { vy: -hz.bounce * (p.gdir ?? 1), jumping: false, pounding: false, onGround: false });   // ácido: te escupe
  }
}
