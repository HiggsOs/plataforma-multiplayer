import { h, btn, panel, toast, copyText, download, pickFile } from '../core/dom.js';
import { Store, shareLink } from '../core/storage.js';
import { Saves, newSave, parseSave, clearedCount, bestCoins } from '../core/saves.js';
import { WORLDS } from '../worlds.js';
import { drawMenuBackground } from '../game/render.js';
import { install } from '../core/install.js';

export function MenuScene({ shared, view } = {}) {
  let app, t = 0, home;
  const play = (levels, back = () => app.go('menu', { shared })) => app.go('lobby', { levels, back });

  const installApp = async () => {
    if (await install.prompt() === 'ios') toast('En Safari: botón Compartir ⬆ → “Agregar a inicio”', 5000);
  };
  const main = () => app.ui(home = h('main', { className: 'sf home' },
    h('div', { className: 'home-content' },
      h('div', { className: 'wordmark' }, h('h1', {}, 'STILL FIVE'), h('i')),
      h('nav', {},
        btn(['Campaña', h('span', {}, '→')], () => app.go('campaign'), { className: 'primary' }),
        btn('Duelos', () => app.go('campaign',{ duels:true }), { className:'duel-link' }),
        h('small', {}, 'PMaker  /  Juego libre'),
        btn('Jugar mundos', slots),
        btn('En línea', () => app.go('online')),
        btn('Crear mundo', () => app.go('editor')),
        btn('Mis mundos', mine),
        shared && btn(`Mundo compartido · ${shared.name}`, sharedView),
        installBtn())),
    h('div', { className: 'location' }, h('small', {}, 'Puerto Áureo'), 'Día de la Reparación  /  2472'),
  ));
  // El aviso de "se puede instalar" puede llegar con el menú ya abierto: el botón aparece solo
  const installBtn = () => {
    const b = btn('📲 Instalar app', installApp);
    const sync = () => { b.hidden = !install.available; };
    install.onChange = () => b.isConnected && sync();
    sync();
    return b;
  };

  const mine = () => {
    const list = Store.all();
    app.ui(panel(
      h('h2', {}, 'Mis mundos'),
      list.length ? h('div', { className: 'list' }, list.map(l => h('div', { className: 'item' },
        h('span', {}, l.name),
        btn('▶', () => play([l], () => app.go('menu'))),
        btn('✏', () => app.go('editor', l), { title: 'Editar' }),
        btn('🔗', async () => copyText(await shareLink(l)), { title: 'Copiar enlace' }),
        btn('🗑', () => confirm(`¿Borrar “${l.name}”?`) && (Store.remove(l.id), mine()), { title: 'Borrar' }),
      ))) : h('p', { className: 'hint' }, 'Aún no guardaste mundos. ¡Crea uno en el editor!'),
      btn('← Volver', main),
    ));
  };

  // Partidas: continuar, empezar nueva, borrar, exportar/importar archivo
  const slots = () => app.ui(panel(
    h('h2', {}, 'Partidas'),
    h('div', { className: 'list' }, Saves.all().map((s, i) => h('div', { className: 'item' },
      h('span', {}, h('b', {}, `Partida ${i + 1}`), h('br'), h('small', { className: 'hint' }, s
        ? `${clearedCount(s, WORLDS)}/${WORLDS.length} mundos · 🪙 ${bestCoins(s)} · ${new Date(s.updated).toLocaleString()}`
        : 'Vacía')),
      s ? [
        btn('▶ Continuar', () => app.go('worlds', { slot: i })),
        btn('⬇', () => download(`pmaker-partida-${i + 1}.json`, JSON.stringify(s, null, 1)), { title: 'Guardar partida en un archivo' }),
        btn('🗑', () => confirm(`¿Borrar la partida ${i + 1}? Se pierde el progreso.`) && (Saves.remove(i), slots()), { title: 'Borrar' }),
      ] : [
        btn('✚ Nueva', () => { Saves.put(i, newSave()); app.go('worlds', { slot: i }); }),
        btn('⬆', () => importSave(i), { title: 'Cargar partida desde un archivo' }),
      ],
    ))),
    btn('← Volver', main),
  ));
  const importSave = async i => {
    const f = await pickFile();
    try { Saves.put(i, parseSave(await f.text())); toast('Partida cargada'); slots(); }
    catch { toast('⚠ Ese archivo no es una partida válida'); }
  };

  const sharedView = () => app.ui(panel(
    h('h2', {}, 'Te compartieron un mundo'),
    h('p', {}, `“${shared.name}”`),
    btn('▶ Jugar', () => play([shared])),
    btn('✏ Editar / remix', () => app.go('editor', { ...shared, id: undefined })),
    btn('💾 Guardar en Mis mundos', () => { Store.save({ ...shared, id: undefined }); toast('Guardado'); }),
    btn('← Menú', main),
  ));

  return {
    enter(a) { app = a; view === 'slots' ? slots() : shared ? sharedView() : main(); },
    update(dt) { t += dt; },
    render(ctx, v) { if (!home?.isConnected) drawMenuBackground(ctx, v, t); },
  };
}
