// Estado de una partida: nivel, jugadores, entidades, partículas y reglas (morir, checkpoint, ganar).
import { Level } from './level.js';
import { TILES, T } from './tiles.js';

// En línea, el personaje de un invitado lo simula su propia máquina (p.remote en el anfitrión).
// Estos campos los puede cambiar el mundo del anfitrión (pisar enemigo, poder, orbe, portal) y se le reenvían.
const HOST_FIELDS = ['vy', 'jumping', 'pounding', 'power', 'gdir', 'abilities', 'orb'];
import { ENTITIES } from './entities.js';
import { createPlayer, updatePlayer } from './player.js';
import { overlap, nudge } from './physics.js';
import { Camera } from './camera.js';
import { drawTile, drawPlayer } from './render.js';

export class World {
  constructor(data, roster) {
    this.data = data;   // datos originales (en red: para restaurar bloques frágiles)
    this.level = new Level(data);
    Object.assign(this, { entities: [], particles: [], crumbles: new Map(), thaws: new Map(), colorOn: false, switchCd: 0, nextId: 1, coins: 0, time: 0, t: 0, deaths: 0, state: 'play', spawn: null, msg: null });
    this.camera = new Camera();

    // Los tiles "especiales" se convierten en entidades o en el punto de inicio
    this.level.forEach((ch, tx, ty, rot) => {
      const def = TILES[ch];
      if (!def) return;
      if (def.spawn) this.spawn ??= { x: tx * T + T / 2, y: (ty + 1) * T };
      else if (def.entity) {
        const E = ENTITIES[def.entity], prev = this.entities.at(-1);
        if (!(E.join && prev?.type === def.entity && E.join(prev, tx * T, ty * T, rot)))   // p. ej. plataformas móviles seguidas
          this.entities.push({ type: def.entity, id: this.nextId++, ...E.create(tx * T, ty * T, def, rot) });
        if (def.keep) return;   // el tile sigue en el nivel (p. ej. el cañón es un bloque sólido)
      } else return;
      this.level.set(tx, ty, '.');
    });
    // Tiles con estado: bloques de color e interruptores (los cambia toggleColors) y ventiladores (soplan en blow)
    this.colorCells = []; this.fans = [];
    this.level.forEach((ch, tx, ty, rot) => {
      const def = TILES[ch];
      if (def?.color || def?.switch) this.colorCells.push({ tx, ty, color: def.color });
      if (def?.fan) this.fans.push({ tx, ty, rot });
    });
    this.entities.forEach(e => ENTITIES[e.type].init?.(e, this));   // con el nivel ya limpio (p. ej. recorrido de plataformas)
    this.spawn ??= { x: T * 2.5, y: T * 2 };
    this.coinsTotal = this.entities.filter(e => e.type === 'coin').length;

    this.players = roster.map((r, i) => Object.assign(createPlayer(i, r.char, r.device), { name: r.name, remote: !!r.remote }));
    this.players.forEach(p => this.place(p));
    this.camera.follow(this.players, this.level, 0, true);
  }

  place(p) {
    const n = this.players.length;
    Object.assign(p, { x: this.spawn.x - p.w / 2 + (p.slot - (n - 1) / 2) * 10, y: this.spawn.y - p.h, vx: 0, vy: 0,
      dead: false, invuln: 1.2, ab: {}, power: null, gdir: 1, pounding: false, lockT: 0, wasGround: false });
  }

  hurt(p, force = false) {
    if (p.dead || this.state !== 'play' || (!force && p.invuln > 0)) return;
    if (p.remote) return this.onRemoteHurt?.(p, force);   // lo resuelve la máquina del invitado
    if (p.power && !force) {   // con poder: pierdes el poder en vez de morir
      p.power = null; p.invuln = 1.2; this.camera.shake = 4;
      return this.burst(p.x + p.w / 2, p.y + p.h / 2, '#fff', 10);
    }
    p.dead = true; p.respawnT = 1; this.deaths++;
    this.burst(p.x + p.w / 2, p.y + p.h / 2, p.color, 16); this.camera.shake = 8;
  }

  win(p) {
    if (this.state !== 'play') return;
    this.state = 'won'; this.wonAt = this.t;
    for (let i = 0; i < 5; i++) this.burst(p.x + p.w / 2, p.y, ['#ffd43b', '#ff6b6b', '#4dabf7', '#51cf66'][i % 4], 12);
    this.onWin?.({ time: Math.round(this.time * 10) / 10, coins: this.coins, total: this.coinsTotal, deaths: this.deaths });
  }

  crumble(tx, ty) {
    const k = tx + ',' + ty;
    if (!this.crumbles.has(k)) this.crumbles.set(k, { tx, ty, t: 0.45, broken: false, ch: this.level.get(tx, ty) });
  }

  burst(x, y, color, n) {
    this.fx?.push([Math.round(x), Math.round(y), color, n]);   // en red, el anfitrión reenvía los efectos
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = 60 + Math.random() * 220;
      this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 100, life: 0.4 + Math.random() * 0.4, color, size: 3 + Math.random() * 4 });
    }
  }

  add(type, x, y, props = {}) {
    this.entities.push({ type, id: this.nextId++, ...ENTITIES[type].create(x, y, props) });
  }

  // Efectos de pararse sobre un tile (onStand) para un cuerpo que no simulamos aquí
  standEffects(p) {
    const g = p.gdir ?? 1, ty = Math.floor((g > 0 ? p.y + p.h + 1 : p.y - 1) / T);
    for (let tx = Math.floor(p.x / T); tx <= Math.floor((p.x + p.w - 0.001) / T); tx++) this.level.def(tx, ty).onStand?.(this, tx, ty, p);
  }

  // Interruptor: alterna qué color es sólido. Un bloque que debería aparecer donde hay alguien espera a que se quite
  toggleColors() {
    if (this.switchCd > 0) return;
    this.colorOn = !this.colorOn; this.switchCd = 0.25; this.camera.shake = 3;
    for (const c of this.colorCells) if (!c.color) this.burst(c.tx * T + 16, c.ty * T + 16, this.colorOn ? '#74c0fc' : '#ff8787', 8);
  }
  applyColors() {
    for (const c of this.colorCells) {
      const tile = { x: c.tx * T, y: c.ty * T, w: T, h: T };
      if (!c.color) { this.level.set(c.tx, c.ty, this.colorOn ? '¡' : '!'); continue; }
      const solid = (c.color === 'r') !== this.colorOn, now = this.level.def(c.tx, c.ty).solid;
      if (solid && !now && this.players.some(p => !p.dead && overlap(p, tile))) continue;
      this.level.set(c.tx, c.ty, c.color === 'r' ? (solid ? 'r' : 'ŕ') : (solid ? 'ḃ' : 'b'));
    }
  }

  // Ácido congelado por el hielo: bloque sólido que se derrite a los 5 s
  freezeAcid(tx, ty) {
    if (!this.level.def(tx, ty).acid) return;
    this.level.set(tx, ty, 'ä'); this.thaws.set(tx + ',' + ty, { tx, ty, t: 5 });
    this.burst(tx * T + 16, ty * T + 10, '#d3f9d8', 6);
  }

  // Ventiladores: el viento alcanza hasta 6 bloques (o hasta un bloque sólido) en la dirección a la que apuntan
  static FAN_RANGE = 6;
  fanStream(f) {
    const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][f.rot];
    let n = 0;
    while (n < World.FAN_RANGE && !this.level.def(f.tx + dx * (n + 1), f.ty + dy * (n + 1)).solid) n++;
    const x0 = Math.min(f.tx, f.tx + dx * n) + (dx > 0 ? 1 : 0), y0 = Math.min(f.ty, f.ty + dy * n) + (dy > 0 ? 1 : 0);
    return { dx, dy, n, x: x0 * T, y: y0 * T, w: (dx ? n : 1) * T, h: (dy ? n : 1) * T };
  }
  blow(p, dt) {
    for (const f of this.fans) {
      const s = this.fanStream(f);
      if (!s.n || !overlap(p, s)) continue;
      if (s.dy) { p.vy = s.dy < 0 ? Math.max(p.vy - 3400 * dt, -430) : Math.min(p.vy + 2400 * dt, 900); p.jumping = false; }
      else nudge(p, this.level, s.dx * 190 * dt, 0);
    }
  }

  // Cuerpos sobre los que se puede parar: jugadores, enemigos congelados y plataformas móviles
  bodies() { return [...this.players, ...this.entities.filter(e => e.frozen > 0 || ENTITIES[e.type].platform)]; }

  say(text) { this.msg = { text, until: this.t + 2 }; }

  update(dt, input) {
    for (const [k, c] of this.crumbles) {
      if ((c.t -= dt) > 0) continue;
      const tile = { x: c.tx * T, y: c.ty * T, w: T, h: T };
      if (!c.broken) { this.level.set(c.tx, c.ty, '.'); c.broken = true; c.t = 3; this.burst(tile.x + 16, tile.y + 16, '#b07d56', 6); }
      else if (!this.players.some(p => !p.dead && overlap(p, tile))) { this.level.set(c.tx, c.ty, c.ch); this.crumbles.delete(k); }
    }

    for (const [k, c] of this.thaws) if ((c.t -= dt) <= 0) { this.level.set(c.tx, c.ty, 'a'); this.thaws.delete(k); }

    if (this.state === 'play') {
      this.time += dt;
      this.switchCd -= dt;
      this.platforms = this.bodies();
      const remote = this.players.filter(p => p.remote && !p.gone);
      const before = remote.map(p => HOST_FIELDS.map(f => p[f]));
      for (const p of this.players) {
        if (!p.remote) updatePlayer(p, input.ctrl(p.device), this, dt);
        else if (p.onGround && !p.dead) this.standEffects(p);   // p. ej. bloques frágiles bajo un invitado
      }
      for (const e of this.entities) ENTITIES[e.type].update?.(e, this, dt);
      for (const p of this.players) for (const e of this.entities)
        if (!p.dead && !e.dead && overlap(p, e)) ENTITIES[e.type].touch?.(e, p, this);
      this.entities = this.entities.filter(e => !e.dead);
      this.applyColors();
      remote.forEach((p, i) => {   // ¿el mundo cambió algo del personaje de un invitado? se lo avisamos
        const patch = {};
        HOST_FIELDS.forEach((f, j) => { if (p[f] !== before[i][j]) patch[f] = p[f]; });
        if (Object.keys(patch).length) this.onRemotePatch?.(p, patch);
      });
    }

    this.updateVisuals(dt);
  }

  // Lo puramente visual (tiempo, partículas, cámara). En red, los invitados sólo ejecutan esto.
  updateVisuals(dt) {
    this.t += dt;
    for (const q of this.particles) { q.vy += 900 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    this.particles = this.particles.filter(q => q.life > 0);
    this.camera.follow(this.players.filter(p => !p.dead), this.level, dt);
  }

  render(ctx, view) {
    const g = ctx.createLinearGradient(0, 0, 0, view.h);
    g.addColorStop(0, '#1b2a4e'); g.addColorStop(1, '#3a2f5b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);

    const cam = this.camera; cam.vw = view.w; cam.vh = view.h; cam.inset = view.inset;
    cam.apply(ctx, view);
    const [x0, y0, x1, y1] = cam.tileBounds(), L = this.level;
    // Lo que se ve fuera del mundo (bajo los botones táctiles o a los lados del nivel): el borde sigue hacia afuera
    // (suelo como suelo, lava como lava, los huecos siguen vacíos), así el nivel no parece recortado
    const edge = (tx, ty) => [Math.max(0, Math.min(L.w - 1, tx)), Math.max(0, Math.min(L.h - 1, ty))];
    const ext = { get: (tx, ty) => L.get(...edge(tx, ty)), def: (tx, ty) => L.def(...edge(tx, ty)) };
    for (let ty = Math.max(0, y0); ty <= y1; ty++)
      for (let tx = x0; tx <= x1; tx++) {
        if (L.inside(tx, ty)) continue;
        const ch = ext.get(tx, ty), d = TILES[ch] ?? {}, fill = d.deadly || d.acid ? ch : d.solid ? '#' : null;
        if (fill) drawTile(ctx, fill, tx * T, ty * T, { level: ext, tx, ty, t: this.t });
      }
    for (let ty = Math.max(0, y0); ty <= Math.min(L.h - 1, y1); ty++)
      for (let tx = Math.max(0, x0); tx <= Math.min(L.w - 1, x1); tx++) {
        const ch = L.get(tx, ty);
        if (ch !== '.') drawTile(ctx, ch, tx * T, ty * T, { level: L, tx, ty, rot: L.rot(tx, ty), t: this.t, shaking: this.crumbles.has(tx + ',' + ty), thawing: this.thaws.get(tx + ',' + ty)?.t < 1.2 });
      }
    ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.lineWidth = 2;   // viento de los ventiladores
    for (const f of this.fans) {
      const s = this.fanStream(f);
      for (let k = 0; k < 3 && s.n; k++) {
        const u = ((this.t * 2.2 + k / 3 + f.tx * 0.37) % 1) * s.n * T, side = (k - 1) * 8;
        const x = s.dy ? s.x + T / 2 + side : (s.dx > 0 ? s.x + u : s.x + s.w - u), y = s.dx ? s.y + T / 2 + side : (s.dy > 0 ? s.y + u : s.y + s.h - u);
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - s.dx * 10, y - s.dy * 10); ctx.stroke();
      }
    }
    ctx.lineWidth = 1;
    // En red, lo que llega de otra máquina se dibuja en su posición suavizada (rx/ry) si la tiene
    const drawAt = (o, draw) => {
      const dx = (o.rx ?? o.x) - o.x, dy = (o.ry ?? o.y) - o.y;
      if (!dx && !dy) return draw();
      ctx.save(); ctx.translate(dx, dy); draw(); ctx.restore();
    };
    for (const e of this.entities) drawAt(e, () => ENTITIES[e.type].draw(ctx, e, this.t));
    for (const p of this.players) drawAt(p, () => drawPlayer(ctx, p, this.t));
    for (const q of this.particles) { ctx.globalAlpha = Math.min(1, q.life * 3); ctx.fillStyle = q.color; ctx.fillRect(q.x, q.y, q.size, q.size); }
    ctx.globalAlpha = 1;

    // HUD
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.font = 'bold 16px system-ui';
    ctx.fillText(L.name, 12, 10);
    ctx.font = '15px system-ui';
    ctx.fillText(`🪙 ${this.coins}/${this.coinsTotal}   ⏱ ${this.time.toFixed(1)}   ☠ ${this.deaths}`, 12, 32);
    if (this.msg && this.t < this.msg.until) {
      ctx.textAlign = 'center'; ctx.font = 'bold 20px system-ui'; ctx.fillText(this.msg.text, view.w / 2, 60);
    }
  }
}
