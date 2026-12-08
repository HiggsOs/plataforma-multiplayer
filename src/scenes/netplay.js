// Juego del invitado (con predicción local, ver net/guest.js).
import { h, btn, panel, toast } from '../core/dom.js';
import { createGuestWorld } from '../net/guest.js';

export function NetClientScene({ levels, index }) {
  let app, s, g, shownWin = false;
  const leave = () => { s.leave(); app.go('online'); };
  const hud = () => app.ui(h('div', { className: 'corner' }, btn('🚪', () => confirm('¿Salir de la sala?') && leave(), { title: 'Salir de la sala' })));
  const load = i => { index = i; shownWin = false; g = createGuestWorld(s, levels[i]); hud(); };

  return {
    enter(a) {
      app = a; s = app.netSession;
      if (!s) return app.go('online');
      app.input.showTouch(true);
      s.ui = {
        snap: d => g.snap(d),
        me: d => g.me(d),
        patch: d => g.patch(d),
        load: d => load(d.index),
        lobby: () => app.go('room'),
        closed: msg => { toast('⚠ ' + msg); s.leave(); app.go('online'); },
      };
      load(index);
    },
    update(dt) {
      const w = g.world;
      g.step(dt, app.input);
      if (w.state === 'won' && !shownWin) {
        shownWin = true;
        app.ui(panel(h('h2', {}, '¡Mundo completado!'), h('p', {}, w.level.name),
          h('p', {}, `⏱ ${w.time}s · 🪙 ${w.coins}/${w.coinsTotal} · ☠ ${w.deaths}`),
          h('p', { className: 'hint' }, 'Esperando al anfitrión…'), btn('🚪 Salir de la sala', leave)));
      }
      if (app.input.keyPressed('Escape') && confirm('¿Salir de la sala?')) leave();
    },
    render(ctx, view) { g.world.render(ctx, view); },
  };
}
