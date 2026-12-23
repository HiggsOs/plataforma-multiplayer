// Abstracción de entrada: cada "dispositivo" (teclado izq/der, mando 0-3, táctil)
// produce las mismas acciones. Los jugadores sólo conocen el id de su dispositivo.
export const ACTIONS = ['left', 'right', 'down', 'jump', 'dash', 'power', 'start'];
const CAMPAIGN_ACTIONS = [...ACTIONS, 'special'];
const DEVICES = ['kbL', 'kbR', 'touch', 'pad0', 'pad1', 'pad2', 'pad3'];

const KEYMAPS = {
  kbL: { left: ['KeyA'], right: ['KeyD'], down: ['KeyS'], jump: ['KeyW', 'Space'], dash: ['ShiftLeft', 'KeyF'], power: ['KeyE', 'KeyG'], special: ['KeyQ'], start: ['Enter'] },
  kbR: { left: ['ArrowLeft'], right: ['ArrowRight'], down: ['ArrowDown'], jump: ['ArrowUp', 'Numpad0', 'Slash'], dash: ['ShiftRight', 'Period', 'Numpad1'], power: ['ControlRight', 'Comma', 'Numpad2'], special: ['KeyM', 'Numpad3'], start: ['Enter'] },
};
const b = (g, i) => !!g.buttons[i]?.pressed;
const PAD = {
  left: g => g.axes[0] < -0.4 || b(g, 14),
  right: g => g.axes[0] > 0.4 || b(g, 15),
  down: g => g.axes[1] > 0.6 || b(g, 13),
  jump: g => b(g, 0),
  dash: g => b(g, 2) || b(g, 5) || b(g, 7),
  power: (g,campaign) => b(g, 1) || b(g, 4) || (!campaign && b(g, 3)),
  special: g => b(g, 3),
  start: g => b(g, 9),
};
const NONE = { held: {}, pressed: {} };

export class Input {
  keys = new Set(); fresh = new Set(); edges = new Set();
  touch = {}; touchEdges = {}; state = {};
  isTouch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;

  constructor(touchEl) {
    this.touchEl = touchEl;
    addEventListener('keydown', e => {
      if (e.target.tagName === 'INPUT') return;
      if (!e.repeat) this.fresh.add(e.code);
      this.keys.add(e.code);
      if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    touchEl?.querySelectorAll('[data-a]').forEach(el => {
      const set = v => e => {
        e.preventDefault();
        this.touch[el.dataset.a] = v;
        if (v && this.campaign) this.touchEdges[el.dataset.a] = true;
      };
      el.addEventListener('pointerdown', set(true));
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(ev, set(false));
    });
  }

  showTouch(on) { this.touchEl?.classList.toggle('show', on && this.isTouch); this._insets = null; }

  // Cuánto tapan los botones táctiles en cada borde (px): la cámara encuadra al personaje fuera de esa zona.
  // Se mide de los botones reales, así que mover un botón en index.html basta.
  touchInsets() {
    const key = innerWidth + 'x' + innerHeight;
    if (this._insets?.key === key) return this._insets;
    const ins = { key, l: 0, r: 0, t: 0, b: 0 };
    if (this.touchEl?.classList.contains('show')) {
      const M = 8, W = innerWidth, H = innerHeight;
      for (const el of this.touchEl.querySelectorAll('button')) {
        const r = el.getBoundingClientRect();
        if (!r.width) continue;
        if (r.left + r.width / 2 < W / 2) ins.l = Math.max(ins.l, r.right + M); else ins.r = Math.max(ins.r, W - r.left + M);
        if (r.bottom > H - 40) ins.b = Math.max(ins.b, H - r.top + M);   // fila de abajo (moverse, dash): ahí está el suelo
      }
    }
    return this._insets = ins;
  }
  down(code) { return this.keys.has(code) || this.edges.has(code); }   // incluye toques más cortos que un frame
  keyPressed(code) { return this.edges.has(code); }

  get actions() { return this.campaign ? CAMPAIGN_ACTIONS : ACTIONS; }
  read(id) {
    const map = KEYMAPS[id];
    if (map) return Object.fromEntries(this.actions.map(a => [a, map[a].some(k => this.down(k))]));
    if (id === 'touch') return this.isTouch ? { ...this.touch, ...this.touchEdges } : null;
    const g = globalThis.navigator?.getGamepads?.()[+id.slice(3)];
    return g ? Object.fromEntries(this.actions.map(a => [a, PAD[a](g,this.campaign)])) : null;
  }

  // Se llama una vez por paso fijo: calcula held/pressed de cada dispositivo.
  poll() {
    this.edges = this.fresh; this.fresh = new Set();
    for (const id of DEVICES) {
      const held = this.read(id);
      if (!held) { delete this.state[id]; continue; }
      const prev = this.state[id]?.held ?? {};
      this.state[id] = { held, pressed: Object.fromEntries(this.actions.map(a => [a, !!held[a] && !prev[a]])) };
    }
    this.touchEdges = {};
  }

  ctrl(id) { return this.state[id] ?? NONE; }
  devices() { return Object.keys(this.state); }
}
