// Editor de mundos: pinta tiles sobre la grilla, prueba al instante y comparte por enlace.
import { h, btn, toast, copyText, download, pickFile } from '../core/dom.js';
import { Store, shareLink } from '../core/storage.js';
import { Level } from '../game/level.js';
import { TILES, T } from '../game/tiles.js';
import { drawTile } from '../game/render.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

function icon(ch) {
  const c = h('canvas', { width: 32, height: 32 }), g = c.getContext('2d');
  if (TILES[ch].tall) g.setTransform(.5, 0, 0, .5, 8, 16);
  drawTile(g, ch, 0, 0, { t: 0 });
  return c;
}

export function EditorScene(data) {
  let app, level, bar, sizeLabel, nameIn, tool = '#', rot = 0, drag = null, hover = null, t = 0;
  const cam = { x: -T, y: 0, zoom: 1 };

  const tileAt = (sx, sy) => [Math.floor((sx / cam.zoom + cam.x) / T), Math.floor((sy / cam.zoom + cam.y) / T)];
  const autosave = () => Store.draft.set(level.toData());
  const setLevel = l => { level = l; if (nameIn) nameIn.value = l.name; updateSize(); autosave(); };
  const updateSize = () => sizeLabel && (sizeLabel.textContent = `${level.w}×${level.h}`);

  const paintTile = (tx, ty, ch) => {
    const r = TILES[ch].rotates ? rot : 0;
    if (!level.inside(tx, ty) || (level.get(tx, ty) === ch && level.rot(tx, ty) === r)) return;
    if (TILES[ch].spawn) level.forEach((c, x, y) => TILES[c]?.spawn && level.set(x, y, '.')); // un solo inicio
    level.set(tx, ty, ch, r);
  };
  const paintLine = (a, b, ch) => {   // interpola para que arrastrar rápido no deje huecos
    const n = Math.max(Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    for (let i = 0; i <= n; i++) paintTile(Math.round(a[0] + (b[0] - a[0]) * i / (n || 1)), Math.round(a[1] + (b[1] - a[1]) * i / (n || 1)), ch);
  };

  const onDown = e => {
    app.canvas.setPointerCapture(e.pointerId);
    const pan = e.button === 1 || tool === 'hand' || app.input.down('Space');
    drag = pan ? { pan: true, sx: e.offsetX, cx: cam.x } : { ch: e.button === 2 ? '.' : tool, last: tileAt(e.offsetX, e.offsetY) };
    if (!pan) paintLine(drag.last, drag.last, drag.ch);
  };
  const onMove = e => {
    hover = tileAt(e.offsetX, e.offsetY);
    if (!drag) return;
    if (drag.pan) cam.x = drag.cx - (e.offsetX - drag.sx) / cam.zoom;
    else { paintLine(drag.last, hover, drag.ch); drag.last = hover; }
  };
  const onUp = () => { if (drag && !drag.pan) autosave(); drag = null; };
  const onWheel = e => { e.preventDefault(); cam.x += (e.deltaX || e.deltaY) / cam.zoom; };
  const listeners = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, wheel: onWheel };

  const toolBtn = (id, content, title) => {
    const b = h('button', { className: 'tool' + (id === tool ? ' on' : ''), title, onclick: () => {
      tool = id; bar.querySelectorAll('.tool').forEach(x => x.classList.toggle('on', x === b));
    } }, content);
    return b;
  };
  const rotate = () => {   // gira el pincel; los íconos de los tiles girables muestran la orientación actual
    rot = (rot + 1) % 4;
    bar.querySelectorAll('[data-rotates] canvas').forEach(c => { c.style.transform = `rotate(${rot * 90}deg)`; });
  };
  const resize = (dw, dh) => { level.resize(dw, dh); updateSize(); autosave(); };

  const actions = {
    test() { autosave(); app.go('lobby', { levels: [level.toData()], back: () => app.go('editor', level.toData()) }); },
    save() { level.id = Store.save(level.toData()); autosave(); toast('💾 Guardado en Mis mundos'); },
    async share() { copyText(await shareLink(level.toData()), '🔗 Enlace copiado: ¡pásaselo a tus amigos!'); },
    export() { download(`${level.name || 'mundo'}.json`, JSON.stringify({ ...level.toData(), id: undefined }, null, 1)); },
    async import() {
      const f = await pickFile();
      try { setLevel(new Level(JSON.parse(await f.text()))); toast('Mundo importado'); } catch { toast('⚠ Archivo inválido'); }
    },
    blank() { if (confirm('¿Empezar un mundo nuevo? (el actual se pierde si no lo guardaste)')) setLevel(Level.blank()); },
  };

  return {
    enter(a) {
      app = a;
      level = new Level(data ?? Store.draft.get() ?? Level.blank().toData());
      nameIn = h('input', { value: level.name, placeholder: 'Nombre del mundo', oninput: e => { level.name = e.target.value; autosave(); } });
      sizeLabel = h('span', { className: 'hint' });
      updateSize();
      bar = h('div', { className: 'bar' },
        Object.keys(TILES).filter(ch => !TILES[ch].hidden).map(ch => { const b = toolBtn(ch, icon(ch), TILES[ch].name); if (TILES[ch].rotates) b.dataset.rotates = ''; return b; }),
        toolBtn('hand', '✋', 'Mover vista (también: clic central, Espacio+arrastrar, rueda, A/D)'),
        btn('⟳', rotate, { title: 'Girar pinchos, plataformas y resortes (tecla R)' }),
        h('span', { className: 'sep' }), nameIn,
        btn('↔−', () => resize(-4, 0), { title: 'Menos ancho' }), btn('↔+', () => resize(4, 0), { title: 'Más ancho' }),
        btn('↕−', () => resize(0, -1), { title: 'Menos alto' }), btn('↕+', () => resize(0, 1), { title: 'Más alto' }), sizeLabel,
        h('span', { className: 'sep' }),
        btn('▶ Probar', actions.test), btn('💾', actions.save, { title: 'Guardar en Mis mundos' }),
        btn('🔗 Compartir', actions.share), btn('⬇', actions.export, { title: 'Exportar archivo' }),
        btn('⬆', actions.import, { title: 'Importar archivo' }), btn('🗋', actions.blank, { title: 'Nuevo' }),
        btn('🏠', () => app.go('menu'), { title: 'Menú' }));
      app.ui(bar, h('div', { className: 'bottom hint' }, 'Clic: pintar · Clic derecho: borrar · R: girar · Rueda / A-D: mover'));
      for (const [ev, fn] of Object.entries(listeners)) app.canvas.addEventListener(ev, fn, { passive: false });
    },
    exit() {
      for (const [ev, fn] of Object.entries(listeners)) app.canvas.removeEventListener(ev, fn);
      autosave();
    },
    update(dt) {
      t += dt;
      if (app.input.keyPressed('KeyR')) rotate();
      const inp = app.input, dir = (inp.down('KeyD') || inp.down('ArrowRight')) - (inp.down('KeyA') || inp.down('ArrowLeft'));
      cam.x += dir * 700 * dt / cam.zoom;
    },
    render(ctx, view) {
      const top = bar.offsetHeight + 6;
      cam.zoom = clamp((view.h - top - 36) / (level.h * T), 0.25, 2);
      const vw = view.w / cam.zoom, LW = level.w * T;
      cam.x = LW + 4 * T < vw ? (LW - vw) / 2 : clamp(cam.x, -2 * T, LW + 2 * T - vw);
      cam.y = -top / cam.zoom;

      ctx.fillStyle = '#0b0e1a'; ctx.fillRect(0, 0, view.w, view.h);
      const z = cam.zoom * view.dpr;
      ctx.setTransform(z, 0, 0, z, -cam.x * z, -cam.y * z);
      ctx.fillStyle = '#1e2748'; ctx.fillRect(0, 0, LW, level.h * T);
      ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1 / cam.zoom; ctx.beginPath();
      for (let x = 0; x <= level.w; x++) { ctx.moveTo(x * T, 0); ctx.lineTo(x * T, level.h * T); }
      for (let y = 0; y <= level.h; y++) { ctx.moveTo(0, y * T); ctx.lineTo(LW, y * T); }
      ctx.stroke();
      level.forEach((ch, tx, ty, rot) => ch !== '.' && drawTile(ctx, ch, tx * T, ty * T, { level, tx, ty, rot, t }));
      if (hover && level.inside(...hover)) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 / cam.zoom; ctx.strokeRect(hover[0] * T, hover[1] * T, T, T);
      }
      ctx.lineWidth = 1;
    },
  };
}
