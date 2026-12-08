import { T } from './tiles.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cámara compartida: encuadra a todos los jugadores vivos y se aleja si se separan.
export class Camera {
  x = 0; y = 0; zoom = 1; shake = 0; vw = 800; vh = 600;

  follow(targets, level, dt, snap = false) {
    if (!targets.length) return;
    const xs = targets.map(p => p.x + p.w / 2), ys = targets.map(p => p.y + p.h / 2);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const base = Math.min(this.vh / (T * 13), this.vw / (T * 20));
    const z = clamp(Math.min(this.vw / (maxX - minX + T * 10), this.vh / (maxY - minY + T * 7)), base * 0.45, base);
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    this.zoom += (z - this.zoom) * k;

    const hw = this.vw / 2 / this.zoom, hh = this.vh / 2 / this.zoom, LW = level.w * T, LH = level.h * T;
    const cx = LW < hw * 2 ? LW / 2 : clamp((minX + maxX) / 2, hw, LW - hw);
    const cy = LH < hh * 2 ? LH - hh : clamp((minY + maxY) / 2 - T, hh, LH - hh);
    this.x += (cx - this.x) * k; this.y += (cy - this.y) * k;
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  apply(ctx, view) {
    const z = this.zoom * view.dpr, j = () => (Math.random() - .5) * this.shake;
    ctx.setTransform(z, 0, 0, z, (view.w / 2 - (this.x + j()) * this.zoom) * view.dpr, (view.h / 2 - (this.y + j()) * this.zoom) * view.dpr);
  }

  tileBounds() {
    const hw = this.vw / 2 / this.zoom + T, hh = this.vh / 2 / this.zoom + T;
    return [Math.floor((this.x - hw) / T), Math.floor((this.y - hh) / T), Math.ceil((this.x + hw) / T), Math.ceil((this.y + hh) / T)];
  }
}
