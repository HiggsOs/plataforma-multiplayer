// Sala en línea: muestra el código / invitación y los jugadores de todas las máquinas. El anfitrión elige mundo y empieza.
import { h, btn, toast, copyText } from '../core/dom.js';
import { Store } from '../core/storage.js';
import { WORLDS } from '../worlds.js';
import { DEVICE_NAMES, HELP, cycleChar, anyPressed, handleLocalJoin, drawCards, cardAt } from './joining.js';

// Cómo llegan los mensajes de cada jugador: directo (misma red, sin pasar por el servidor) o por el servidor
const LINK = { direct: '⚡ Directo', connecting: '🔌 Conectando…', server: '🌐 Por servidor' };

export function RoomScene() {
  let app, s, cards = [], worldSel;
  const leave = () => { s.leave(); app.go('online'); };
  const inviteLink = () => {
    const u = new URL(location.href);
    u.hash = ''; u.search = '';
    const server = new URLSearchParams(location.search).get('server');
    if (server) u.searchParams.set('server', server);
    u.searchParams.set('room', s.code);
    return u.toString();
  };
  const mineChanged = () => s.setMine(s.mine.map(m => ({ ...m })));

  // Opciones de mundo: los incluidos (empieza en el elegido y sigue) o uno de "Mis mundos"
  const choices = () => [
    ...WORLDS.map((w, i) => ({ label: w.name, levels: WORLDS, index: i })),
    ...Store.all().map(l => ({ label: `📂 ${l.name}`, levels: [l], index: 0 })),
  ];
  const start = () => {
    if (!s.isHost) return;
    if (!s.roster.length) { s.mine.push({ device: app.input.isTouch ? 'touch' : 'kbL', char: 0 }); mineChanged(); }
    const c = choices()[worldSel.value];
    app.go('play', s.startAsHost(c.levels.map(({ name, rows, rot }) => ({ name, rows, rot })), c.index));
  };
  const onTap = e => {
    const r = s.roster[cardAt(cards, e)];
    const m = r && s.isMine(r) && s.mine.find(m => m.device === r.device);
    if (m) { cycleChar(m, 1); mineChanged(); }
    else if (!r && app.input.isTouch && !s.mine.some(m => m.device === 'touch')) { s.mine.push({ device: 'touch', char: 0 }); mineChanged(); }
  };

  return {
    enter(a) {
      app = a; s = app.netSession;
      if (!s) return app.go('online');
      s.ui = {
        roster() {},
        start: d => app.go('netclient', d),
        closed: msg => { toast('⚠ ' + msg); s.leave(); app.go('online'); },
      };
      worldSel = h('select', {}, choices().map((c, i) => h('option', { value: i }, c.label)));
      app.ui(h('div', { className: 'bottom' },
        h('span', { className: 'code' }, `${s.isPublic ? '🌍' : '🔒'} ${s.code}`),
        btn('🔗 Invitar', () => copyText(inviteLink(), '🔗 Invitación copiada: pásasela a tus compañeros')),
        s.isHost ? [worldSel, btn('▶ Empezar', start)] : h('span', { className: 'hint' }, 'Esperando a que el anfitrión empiece…'),
        btn('🚪 Salir', leave)));
      app.canvas.addEventListener('pointerdown', onTap);
      if (s.isHost) s.rebuild(); else s.setMine(s.mine);   // anuncia mis jugadores locales
    },
    exit() { app.canvas?.removeEventListener('pointerdown', onTap); },
    update() {
      const inp = app.input;
      if (inp.keyPressed('Escape')) return leave();
      if (s.isHost && anyPressed(inp, 'start')) return start();
      const othersCount = s.roster.filter(r => !s.isMine(r)).length;
      if (handleLocalJoin(inp, s.mine, 4 - othersCount)) mineChanged();
    },
    render(ctx, view) {
      cards = drawCards(ctx, view,
        `${s.name} · código ${s.code}`,
        `${s.isPublic ? 'Sala pública' : 'Sala privada: comparte el código o la invitación'} · ${HELP}${s.isHost ? ' · Enter/Start: empezar' : ''}`,
        s.roster.map(r => ({
          char: r.char, editable: s.isMine(r),
          title: `${r.name}${s.isMine(r) ? ' (tú)' : ''}`.slice(0, 16),
          sub: s.isMine(r) ? DEVICE_NAMES[r.device] ?? r.device : LINK[s.net.linkTo(r.owner)],
        })), 'Esperando jugador…');
    },
  };
}
