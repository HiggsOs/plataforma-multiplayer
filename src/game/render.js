// Dibujo compartido por juego, editor y menús. Sólo figuras geométricas.
import { TILES, T } from './tiles.js';
import { ENTITIES } from './entities.js';
import { POWERS } from './powers.js';
import { CHARACTERS, PLAYER_COLORS } from './player.js';

const poly = (c, pts) => { c.beginPath(); pts.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.fill(); };
export const SHAPES = {
  square: (c, w, h) => c.fillRect(-w / 2, -h / 2, w, h),
  circle: (c, w, h) => { c.beginPath(); c.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2); c.fill(); },
  triangle: (c, w, h) => poly(c, [[-w / 2, h / 2], [w / 2, h / 2], [0, -h / 2]]),
  diamond: (c, w, h) => poly(c, [[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]]),
};

export function drawTile(ctx, ch, x, y, info = {}) {
  const def = TILES[ch];
  if (!def) return;
  if (def.rotates && info.rot && !def.drawsRot) {   // gira el dibujo alrededor del centro del tile
    ctx.save(); ctx.translate(x + T / 2, y + T / 2); ctx.rotate(info.rot * Math.PI / 2); ctx.translate(-x - T / 2, -y - T / 2);
    drawTile(ctx, ch, x, y, { ...info, rot: 0 }); ctx.restore();
    return;
  }
  if (def.draw) return def.draw(ctx, x, y, info);
  if (def.entity) { const E = ENTITIES[def.entity]; E.draw(ctx, E.create(x, y, def), info.t ?? 0); }   // vista previa (editor)
}

export function drawShape(ctx, shape, color, x, y, w, h, facing = 1) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = color; SHAPES[shape](ctx, w, h);
  ctx.fillStyle = '#fff';
  const ex = facing * w * 0.12, s = Math.max(3, w * 0.16);
  ctx.fillRect(ex - s * 1.4, -s * 0.6, s, s * 1.3); ctx.fillRect(ex + s * 0.4, -s * 0.6, s, s * 1.3);
  ctx.restore();
}

export function drawPlayer(ctx, p, t) {
  if (p.dead || (p.invuln > 0 && Math.floor(t * 20) % 2)) return;
  const stretch = p.onGround ? 1 : Math.min(1.25, 1 + Math.abs(p.vy) / 3000);
  const g = p.gdir ?? 1, sy = p.squash * stretch, sx = 1 / sy, cx = p.x + p.w / 2, feet = g > 0 ? p.y + p.h : p.y;
  ctx.save(); ctx.translate(cx, feet); ctx.scale(sx, sy * g);   // con gravedad invertida se dibuja de cabeza
  if (p.gliding) { ctx.fillStyle = '#fff6'; ctx.fillRect(-p.w, -p.h * .8, p.w * 2, 4); }
  if (p.dashing) { ctx.fillStyle = p.color + '55'; ctx.fillRect(-p.facing * p.w * 1.5 - p.w / 2, -p.h, p.w, p.h); }
  const pw = POWERS[p.power];
  if (pw) { ctx.shadowColor = pw.color; ctx.shadowBlur = 14; }
  drawShape(ctx, p.char.shape, p.color, 0, -p.h / 2, p.w + 4, p.h + 2, p.facing);
  ctx.restore();
  ctx.fillStyle = p.color; ctx.font = 'bold 10px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${p.name?.slice(0, 10) || `P${p.slot + 1}`}${pw ? ' ' + pw.icon : ''}`, cx, g > 0 ? p.y - 6 : p.y + p.h + 16);
}

// Fondo animado de los menús: figuras de los personajes flotando
export function drawMenuBackground(ctx, view, t) {
  ctx.fillStyle = '#0f1220'; ctx.fillRect(0, 0, view.w, view.h);
  for (let i = 0; i < 14; i++) {
    const c = CHARACTERS[i % 4], s = 20 + (i * 7) % 30;
    const x = ((i * 137 + t * (20 + i * 3)) % (view.w + 100)) - 50;
    const y = view.h * ((i * 0.37) % 1) + Math.sin(t + i) * 20;
    ctx.globalAlpha = 0.35; drawShape(ctx, c.shape, PLAYER_COLORS[i % 4], x, y, s, s); ctx.globalAlpha = 1;
  }
}
