import { h, btn, panel } from '../core/dom.js';
import { World } from '../game/world.js';

// Ganchos opcionales (los usa el anfitrión en línea): input (adaptador de controles), onLoad(i, world), afterTick(world)
export function PlayScene({ levels, players, back, index = 0, onClear, input, onLoad, afterTick }) {
  let app, world, paused = false;
  const isLast = () => index >= levels.length - 1;
  const hud = () => app.ui(h('div', { className: 'corner' }, btn('⏸', pause)));
  const load = i => { index = i; paused = false; world = new World(levels[i], players); world.onWin = win; onLoad?.(i, world); hud(); };
  const next = () => isLast() ? back() : load(index + 1);

  const pause = () => {
    paused = true;
    app.ui(panel(h('h2', {}, 'Pausa'),
      btn('▶ Continuar', () => { paused = false; hud(); }),
      btn('↻ Reiniciar', () => load(index)),
      btn('🚪 Salir', back)));
  };
  const win = s => { onClear?.(index, s); showWin(s); };
  const showWin = s => app.ui(panel(
    h('h2', {}, '¡Mundo completado!'),
    h('p', {}, world.level.name),
    h('p', {}, `⏱ ${s.time}s · 🪙 ${s.coins}/${s.total} · ☠ ${s.deaths}`),
    onClear && h('p', { className: 'hint' }, isLast() ? '💾 Progreso guardado' : `💾 Progreso guardado · 🔓 ${levels[index + 1].name}`),
    btn(isLast() ? '🏁 Terminar' : '▶ Siguiente', next),
    btn('↻ Repetir', () => load(index)),
    h('p', { className: 'hint' }, 'o pulsa SALTAR'),
  ));

  return {
    enter(a) { app = a; app.input.showTouch(true); load(index); },
    update(dt) {
      const inp = input ?? app.input, any = action => players.some(p => inp.ctrl(p.device).pressed[action]);
      inp.step?.();
      if (world.state === 'won') {
        world.update(dt, inp); afterTick?.(world);
        if (world.t - world.wonAt > 0.8 && any('jump')) next();
        return;
      }
      if (inp.keyPressed('Escape') || any('start')) return paused ? (paused = false, hud()) : pause();
      if (!paused) { world.update(dt, inp); afterTick?.(world); }
    },
    render(ctx, view) { world.render(ctx, view); },
  };
}
