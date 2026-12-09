// En celular los botones táctiles no deben tapar al personaje (en especial al empezar, pegado al borde del mundo).
import assert from 'node:assert/strict';
import { WORLDS } from '../src/worlds.js';
import { World } from '../src/game/world.js';

// Botones de index.html (left/bottom en px, 76x76) en una pantalla de celular horizontal
const BTN = [['l', 16, 28], ['l', 104, 28], ['l', 60, 108], ['r', 110, 28], ['r', 110, 118], ['r', 20, 70]];
const rects = (vw, vh) => BTN.map(([side, off, bot]) => {
  const x = side === 'l' ? off : vw - off - 76;
  return { x0: x, x1: x + 76, y0: vh - bot - 76, y1: vh - bot };
});
// Lo mismo que calcula Input.touchInsets() con esos botones (margen 8)
const insetsFor = (vw, vh) => {
  const ins = { l: 0, r: 0, t: 0, b: 0 };
  for (const r of rects(vw, vh)) {
    if ((r.x0 + r.x1) / 2 < vw / 2) ins.l = Math.max(ins.l, r.x1 + 8); else ins.r = Math.max(ins.r, vw - r.x0 + 8);
    if (r.y1 > vh - 40 || (vh > vw && r.y0 > vh * 0.6)) ins.b = Math.max(ins.b, vh - r.y0 + 8);
  }
  return ins;
};
const fakeCtx = new Proxy({}, { get: (o, k) => k in o ? o[k] : (k === 'createLinearGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 0 }) : () => {}), set: (o, k, v) => (o[k] = v, true) });

for (const [vw, vh, label] of [[844, 390, 'celular horizontal'], [740, 360, 'celular chico'], [1024, 600, 'tablet'], [390, 844, 'celular vertical']]) {
  for (const data of WORLDS) {
    const w = new World(data, [{ device: 'touch', char: 0 }]);
    const view = { w: vw, h: vh, dpr: 1, inset: insetsFor(vw, vh) };
    w.render(fakeCtx, view);                       // la cámara toma el tamaño y los bordes tapados
    w.camera.follow(w.players, w.level, 0, true);  // encuadre del inicio
    const c = w.camera, [sx, sy] = c.center(), p = w.players[0];
    const scr = { x0: sx + (p.x - c.x) * c.zoom, y0: sy + (p.y - c.y) * c.zoom };
    scr.x1 = scr.x0 + p.w * c.zoom; scr.y1 = scr.y0 + p.h * c.zoom;
    for (const b of rects(vw, vh)) {
      const hit = scr.x0 < b.x1 && scr.x1 > b.x0 && scr.y0 < b.y1 && scr.y1 > b.y0;
      assert(!hit, `${label}: en ${data.name} un botón tapa al personaje al empezar`);
    }
    assert(scr.y1 <= vh - view.inset.b + 1, `${label}: ${data.name} el suelo queda sobre la fila de botones`);
  }
  console.log(`✓ botones táctiles no tapan al personaje al empezar (${label} ${vw}x${vh}, ${WORLDS.length} mundos)`);
}

// Sin botones (computadora) el encuadre no cambia
const w = new World(WORLDS[0], [{ device: 'kbL', char: 0 }]);
w.render(fakeCtx, { w: 1280, h: 720, dpr: 1 });
assert.deepEqual(w.camera.center(), [640, 360]);
console.log('✓ sin controles táctiles la cámara usa toda la pantalla');

// Bajo los botones se ve fuera del mundo: el borde del nivel sigue (suelo/lava), en vez de una franja vacía
{
  const rects = [];
  const ctx = new Proxy({}, { get: (o, k) => k === 'fillRect' ? (x, y, w, h) => rects.push([x, y, w, h]) : fakeCtx[k], set: () => true });
  const data = WORLDS[0], w = new World(data, [{ device: 'touch', char: 0 }]), view = { w: 844, h: 390, dpr: 1, inset: insetsFor(844, 390) };
  w.render(fakeCtx, view); w.camera.follow(w.players, w.level, 0, true);
  w.render(ctx, view);
  const LH = w.level.h * 32, r = w.camera.worldRect();
  assert(r.y1 > LH + 32, 'en celular horizontal se ve algo bajo el borde del mundo');
  assert(rects.some(([x, y]) => y >= LH && y < r.y1), 'bajo el mundo se dibuja el suelo que continúa');
  rects.length = 0; w.camera.x = 0; w.render(ctx, view);
  assert(rects.some(([x, y]) => x < 0 && y >= 0), 'a la izquierda del mundo también continúa el suelo');
  console.log('✓ fuera del mundo (bajo los botones y a los lados) el nivel continúa en vez de verse vacío');
}
