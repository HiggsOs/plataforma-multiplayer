// Piezas compartidas por la sala local y la sala en línea.
import { CHARACTERS, PLAYER_COLORS } from '../game/player.js';
import { ABILITIES } from '../game/abilities.js';
import { drawShape } from '../game/render.js';

export const DEVICE_NAMES = { kbL: 'Teclado WASD', kbR: 'Teclado flechas', touch: 'Táctil', pad0: 'Mando 1', pad1: 'Mando 2', pad2: 'Mando 3', pad3: 'Mando 4' };
export const HELP = 'SALTAR: unirse · ←/→: personaje · DASH: salir';

export const cycleChar = (s, d) => { s.char = (s.char + d + CHARACTERS.length) % CHARACTERS.length; };
export const anyPressed = (input, action) => input.devices().some(id => input.ctrl(id).pressed[action]);

// Dispositivos locales: SALTAR se une, ←/→ cambia personaje, DASH sale. Devuelve true si cambió algo.
export function handleLocalJoin(input, mine, max = 4) {
  let changed = false;
  for (const id of input.devices()) {
    const c = input.ctrl(id), s = mine.find(s => s.device === id);
    if (!s) {
      if (c.pressed.jump && mine.length < max) { mine.push({ device: id, char: mine.length % CHARACTERS.length }); changed = true; }
      continue;
    }
    if (c.pressed.left || c.pressed.right) { cycleChar(s, c.pressed.right ? 1 : -1); changed = true; }
    if (c.pressed.dash) { mine.splice(mine.indexOf(s), 1); changed = true; }
  }
  return changed;
}

// Dibuja 4 tarjetas de jugador. cards[i]: null (vacía) o { char, title, sub, editable }. Devuelve sus rectángulos (para toques).
export function drawCards(ctx, view, title, help, cards, emptyText = 'Pulsa SALTAR') {
  ctx.fillStyle = '#0f1220'; ctx.fillRect(0, 0, view.w, view.h);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px system-ui'; ctx.fillText(title, view.w / 2, 40);
  ctx.font = '13px system-ui'; ctx.globalAlpha = .7; ctx.fillText(help, view.w / 2, 70); ctx.globalAlpha = 1;

  const gap = 10, cw = Math.min(200, (view.w - gap * 5) / 4), ch = Math.min(280, view.h - 190);
  const x0 = (view.w - cw * 4 - gap * 3) / 2, y0 = 95, fs = Math.max(10, Math.min(14, cw / 13));
  return [0, 1, 2, 3].map(i => {
    const x = x0 + i * (cw + gap), card = cards[i], cx = x + cw / 2;
    ctx.fillStyle = '#1a1f36'; ctx.fillRect(x, y0, cw, ch);
    ctx.strokeStyle = card ? PLAYER_COLORS[i] : '#2e3760'; ctx.lineWidth = 3; ctx.strokeRect(x, y0, cw, ch); ctx.lineWidth = 1;
    ctx.fillStyle = '#fff'; ctx.font = `bold ${fs + 4}px system-ui`;
    ctx.fillText(card?.title ?? `P${i + 1}`, cx, y0 + 22);
    if (!card) { ctx.globalAlpha = .5; ctx.font = `${fs}px system-ui`; ctx.fillText(emptyText, cx, y0 + ch / 2); ctx.globalAlpha = 1; }
    else {
      const c = CHARACTERS[card.char], size = Math.min(56, cw * .4);
      drawShape(ctx, c.shape, PLAYER_COLORS[i], cx, y0 + 50 + size / 2, size, size);
      ctx.fillStyle = '#fff'; ctx.font = `bold ${fs + 2}px system-ui`;
      ctx.fillText(card.editable ? `◀ ${c.name} ▶` : c.name, cx, y0 + 70 + size);
      ctx.font = `${fs - 1}px system-ui`; ctx.globalAlpha = .6; ctx.fillText(card.sub ?? '', cx, y0 + 90 + size);
      ctx.globalAlpha = 1; ctx.font = `${fs}px system-ui`;
      c.abilities.filter(a => a !== 'run').forEach((a, j) => ctx.fillText('• ' + ABILITIES[a].label, cx, y0 + 116 + size + j * (fs + 6)));
    }
    return { x, y: y0, w: cw, h: ch };
  });
}

export const cardAt = (cards, e) => cards.findIndex(r => e.offsetX > r.x && e.offsetX < r.x + r.w && e.offsetY > r.y && e.offsetY < r.y + r.h);
