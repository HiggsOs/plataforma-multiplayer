// Elegir mundo dentro de una partida: sólo se pueden jugar los desbloqueados.
import { h, btn, panel } from '../core/dom.js';
import { Saves, isUnlocked, clearedCount, bestCoins, recordClear } from '../core/saves.js';
import { WORLDS } from '../worlds.js';
import { drawMenuBackground } from '../game/render.js';

export function WorldsScene({ slot }) {
  let app, t = 0;

  const play = index => app.go('lobby', {
    levels: WORLDS, index,
    back: () => app.go('worlds', { slot }),
    onClear: (i, stats) => Saves.put(slot, recordClear(Saves.get(slot), WORLDS[i].name, stats)),   // guardado automático
  });

  const card = (world, i, save) => {
    const open = isUnlocked(save, WORLDS, i), best = save.cleared[world.name];
    const [num, ...title] = world.name.split(' ');
    return btn(
      [h('b', {}, open ? world.name : `🔒 ${num}`),
       h('div', { className: 'hint' }, best ? `✓ ⏱ ${best.time}s · 🪙 ${best.coins}/${best.total} · ☠ ${best.deaths}` : open ? '¡Por jugar!' : 'Completa el anterior')],
      () => play(i),
      { disabled: !open, className: 'world' + (open && !best ? ' next' : ''), title: open ? title.join(' ') : 'Bloqueado' });
  };

  const show = () => {
    const save = Saves.get(slot);
    if (!save) return app.go('menu', { view: 'slots' });
    app.ui(panel(
      h('h2', {}, `Partida ${slot + 1}`),
      h('p', { className: 'hint' }, `${clearedCount(save, WORLDS)}/${WORLDS.length} mundos completados · 🪙 ${bestCoins(save)}`),
      h('div', { className: 'grid' }, WORLDS.map((w, i) => card(w, i, save))),
      btn('← Partidas', () => app.go('menu', { view: 'slots' })),
    ));
  };

  return {
    enter(a) { app = a; show(); },
    update(dt) { t += dt; if (app.input.keyPressed('Escape')) app.go('menu', { view: 'slots' }); },
    render(ctx, view) { drawMenuBackground(ctx, view, t); },
  };
}
