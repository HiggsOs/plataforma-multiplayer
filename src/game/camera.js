import { T } from './tiles.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Cámara compartida: encuadra a todos los jugadores vivos y se aleja si se separan.
// inset: bordes de la pantalla tapados (botones táctiles). Se encuadra dentro de la zona libre
// y el borde del mundo puede quedar debajo de los botones, así el personaje nunca queda tapado.
export class Camera {
  x = 0; y = 0; zoom = 1; shake = 0; vw = 800; vh = 600; inset = null;

  // Zona libre de la pantalla. Si los botones taparían casi todo (celular vertical), se ignoran en ese eje.
  safe() {
    let { l = 0, r = 0, t = 0, b = 0 } = this.inset ?? {};
    if (this.vw - l - r < this.vw * 0.4) l = r = 0;
    if (this.vh - t - b < this.vh * 0.5) t = b = 0;
    return { l, t, w: this.vw - l - r, h: this.vh - t - b };
  }

  follow(targets, level, dt, snap = false) {
    if (!targets.length) return;
    const xs = targets.map(p => p.x + p.w / 2), ys = targets.map(p => p.y + p.h / 2);
    const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const s = this.safe();
    // En celular vertical, ajustar al ancho dejaría mucho cielo vacío: se acerca hasta llenar el alto del nivel
    // (sin mostrar menos de 11 bloques de ancho)
    const base = Math.max(Math.min(s.h / (T * 13), s.w / (T * 20)), Math.min(s.h / (level.h * T), s.w / (T * 11)));
    const z = clamp(Math.min(s.w / (maxX - minX + T * 10), s.h / (maxY - minY + T * 7)), base * 0.45, base);
    const k = snap ? 1 : 1 - Math.exp(-dt * 6);
    this.zoom += (z - this.zoom) * k;

    const hw = s.w / 2 / this.zoom, hh = s.h / 2 / this.zoom, LW = level.w * T, LH = level.h * T;
    const cx = LW < hw * 2 ? LW / 2 : clamp((minX + maxX) / 2, hw, LW - hw);
    const cy = LH < hh * 2 ? LH - hh : clamp((minY + maxY) / 2 - T, hh, LH - hh);
    this.x += (cx - this.x) * k; this.y += (cy - this.y) * k;
    this.shake = Math.max(0, this.shake - dt * 30);
  }

  apply(ctx, view) {
    const z = this.zoom * view.dpr, j = () => (Math.random() - .5) * this.shake, [sx, sy] = this.center();
    ctx.setTransform(z, 0, 0, z, (sx - (this.x + j()) * this.zoom) * view.dpr, (sy - (this.y + j()) * this.zoom) * view.dpr);
  }

  // Punto de la pantalla donde se dibuja el centro de la cámara: el centro de la zona libre
  center() { const s = this.safe(); return [s.l + s.w / 2, s.t + s.h / 2]; }

  // Rectángulo del mundo visible en toda la pantalla (incluida la zona bajo los botones)
  worldRect() {
    const [sx, sy] = this.center(), z = this.zoom;
    return { x0: this.x - sx / z, y0: this.y - sy / z, x1: this.x + (this.vw - sx) / z, y1: this.y + (this.vh - sy) / z };
  }

  tileBounds() {
    const r = this.worldRect();
    return [Math.floor(r.x0 / T) - 1, Math.floor(r.y0 / T) - 1, Math.ceil(r.x1 / T) + 1, Math.ceil(r.y1 / T) + 1];
  }
}
