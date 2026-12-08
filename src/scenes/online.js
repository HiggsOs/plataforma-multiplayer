// Menú en línea: crear sala (pública o privada), unirse con código, o elegir una sala pública.
import { h, btn, panel, toast } from '../core/dom.js';
import { connect } from '../net/net.js';
import { RoomSession } from '../net/session.js';
import { drawMenuBackground } from '../game/render.js';

const NAME_KEY = 'pmaker.name';

export function OnlineScene({ code: inviteCode } = {}) {
  let app, net, t = 0, timer, handedOver = false, gone = false;
  const offs = [];
  const status = h('p', { className: 'hint' }, 'Conectando al servidor…');
  const list = h('div', { className: 'list' }, h('p', { className: 'hint' }, '…'));
  const nameIn = h('input', { value: localStorage.getItem(NAME_KEY) || '', placeholder: 'Tu nombre', maxLength: 20,
    oninput: e => { localStorage.setItem(NAME_KEY, e.target.value); net?.send({ t: 'hello', name: e.target.value }); } });
  const codeIn = h('input', { placeholder: 'CÓDIGO', maxLength: 5, style: 'text-transform:uppercase;width:110px;letter-spacing:3px',
    onkeydown: e => e.key === 'Enter' && join(codeIn.value) });
  const actions = [];
  const action = (label, fn) => { const b = btn(label, fn, { disabled: true }); actions.push(b); return b; };

  const create = isPublic => net.send({ t: 'create', isPublic });
  const join = code => code.trim() && net.send({ t: 'join', code: code.trim().toUpperCase() });
  const playerName = () => nameIn.value.trim() || `Jugador ${net.id}`;
  const enterRoom = (m, isHost) => {
    handedOver = true;
    app.netSession = new RoomSession(app, net, { code: m.code, name: m.name, isPublic: m.isPublic, isHost, playerName: playerName() });
    app.go('room');
  };
  const showRooms = rooms => list.replaceChildren(...(rooms.length
    ? rooms.map(r => h('div', { className: 'item' }, h('span', {}, `${r.name} · ${r.players}/${r.max}`), btn('Unirse', () => join(r.code))))
    : [h('p', { className: 'hint' }, 'No hay salas públicas abiertas. ¡Crea una!')]));

  return {
    async enter(a) {
      app = a;
      app.ui(panel(
        h('h2', {}, '🌐 En línea'), status,
        h('div', { className: 'item' }, h('span', {}, 'Tu nombre'), nameIn),
        h('h3', {}, 'Crear sala'),
        h('div', { className: 'item' },
          action('🌍 Pública', () => create(true)),
          action('🔒 Privada', () => create(false))),
        h('p', { className: 'hint' }, 'Pública: aparece en la lista. Privada: sólo entran con el código o tu invitación.'),
        h('h3', {}, 'Unirse con código'),
        h('div', { className: 'item' }, codeIn, action('Unirse', () => join(codeIn.value))),
        h('h3', {}, 'Salas públicas'), list,
        btn('← Volver', () => app.go('menu')),
      ));
      try { net = await connect(); }
      catch (err) { status.textContent = `⚠ ${err.message}. ¿Iniciaste el servidor con "npm start"?`; return; }
      if (gone) return net.close();   // el usuario salió mientras conectaba
      status.textContent = 'Conectado ✓';
      actions.forEach(b => { b.disabled = false; });
      net.send({ t: 'hello', name: playerName() });
      offs.push(
        net.on('rooms', m => showRooms(m.rooms)),
        net.on('created', m => enterRoom(m, true)),
        net.on('joined', m => enterRoom(m, false)),
        net.on('error', m => toast('⚠ ' + m.msg)),
        net.on('disconnect', () => { status.textContent = '⚠ Se perdió la conexión'; actions.forEach(b => { b.disabled = true; }); }),
      );
      net.send({ t: 'list' });
      timer = setInterval(() => net.send({ t: 'list' }), 3000);
      if (inviteCode) { codeIn.value = inviteCode; join(inviteCode); }   // llegó por un enlace de invitación
    },
    exit() {
      gone = true;
      clearInterval(timer); offs.forEach(off => off());
      if (net && !handedOver) net.close();
    },
    update(dt) { t += dt; if (app.input.keyPressed('Escape')) app.go('menu'); },
    render(ctx, view) { drawMenuBackground(ctx, view, t); },
  };
}
