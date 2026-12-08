// Sala local: cada dispositivo se une pulsando SALTAR y elige personaje con ←/→.
import { h, btn } from '../core/dom.js';
import { DEVICE_NAMES, HELP, cycleChar, anyPressed, handleLocalJoin, drawCards, cardAt } from './joining.js';

export function LobbyScene({ levels, back, ...rest }) {   // rest: index, onClear… se pasan tal cual al juego
  let app, slots, cards = [];
  const start = () => {
    if (!slots.length) slots.push({ device: app.input.isTouch ? 'touch' : 'kbL', char: 0 });
    app.go('play', { ...rest, levels, players: slots, back });
  };
  const onTap = e => {   // tocar/clic en una tarjeta: cambia personaje (o se une con táctil)
    const i = cardAt(cards, e);
    if (slots[i]) cycleChar(slots[i], 1);
    else if (i >= 0 && app.input.isTouch && !slots.some(s => s.device === 'touch')) slots.push({ device: 'touch', char: slots.length % 4 });
  };

  return {
    enter(a) {
      app = a; slots = app.session.players;
      app.ui(h('div', { className: 'bottom' }, btn('▶ Empezar', start), btn('← Volver', back)));
      app.canvas.addEventListener('pointerdown', onTap);
    },
    exit() { app.canvas.removeEventListener('pointerdown', onTap); },
    update() {
      if (app.input.keyPressed('Escape')) return back();
      if (anyPressed(app.input, 'start')) return start();
      handleLocalJoin(app.input, slots);
    },
    render(ctx, view) {
      cards = drawCards(ctx, view, 'Jugadores', `${HELP} · Enter/Start: empezar · Poderes: botón PODER`,
        slots.map(s => ({ char: s.char, sub: DEVICE_NAMES[s.device] ?? s.device, editable: true })));
    },
  };
}
