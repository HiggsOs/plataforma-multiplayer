// Un nivel es una grilla de caracteres (tiles) + una grilla paralela de rotaciones (0-3, cuartos de vuelta horaria).
// Mismo formato en archivos, enlaces y editor. `rot` sólo se guarda si algún tile está girado.
import { TILES, T } from './tiles.js';

export class Level {
  constructor({ id, name = 'Sin nombre', rows, rot }) {
    this.id = id; this.name = name;
    this.h = rows.length; this.w = Math.max(...rows.map(r => r.length));
    this.cells = rows.map(r => r.padEnd(this.w, '.').split(''));
    this.rots = this.cells.map((r, y) => r.map((_, x) => +(rot?.[y]?.[x] ?? 0) & 3));
  }
  inside(tx, ty) { return tx >= 0 && ty >= 0 && tx < this.w && ty < this.h; }
  get(tx, ty) {
    if (tx < 0 || tx >= this.w) return '#';          // paredes invisibles a los lados
    if (ty < 0 || ty >= this.h) return '.';          // cielo abierto y vacío abajo
    return this.cells[ty][tx];
  }
  rot(tx, ty) { return this.inside(tx, ty) ? this.rots[ty][tx] : 0; }
  def(tx, ty) { return TILES[this.get(tx, ty)] ?? TILES['.']; }
  set(tx, ty, ch, r = 0) {
    if (!this.inside(tx, ty)) return;
    this.cells[ty][tx] = ch;
    this.rots[ty][tx] = TILES[ch]?.rotates ? r & 3 : 0;   // sólo algunos tiles se pueden girar
  }
  standable(px, py) {
    const tx = Math.floor(px / T), ty = Math.floor(py / T), d = this.def(tx, ty);
    return d.solid || (d.oneway && this.rot(tx, ty) === 0);
  }
  forEach(fn) { this.cells.forEach((row, ty) => row.forEach((ch, tx) => fn(ch, tx, ty, this.rots[ty][tx]))); }

  resize(dw, dh) {
    const grids = [[this.cells, '.'], [this.rots, 0]];
    if (this.w + dw >= 12) {
      this.w += dw;
      for (const [g, fill] of grids) g.forEach(r => dw > 0 ? r.push(...Array(dw).fill(fill)) : r.splice(dw));
    }
    if (this.h + dh >= 8) {
      this.h += dh;
      for (const [g, fill] of grids) {
        if (dh > 0) for (let i = 0; i < dh; i++) g.unshift(Array(this.w).fill(fill)); // crece hacia arriba
        else g.splice(0, -dh);
      }
    }
  }

  toData() {
    const data = { id: this.id, name: this.name, rows: this.cells.map(r => r.join('')) };
    if (this.rots.some(r => r.some(Boolean))) data.rot = this.rots.map(r => r.join(''));
    return data;
  }

  static blank(w = 48, h = 15) {
    return new Level({ name: 'Mi mundo', rows: Array.from({ length: h }, (_, y) =>
      y >= h - 2 ? '#'.repeat(w) : y === h - 3 ? '..P'.padEnd(w - 3, '.') + 'G..' : '.'.repeat(w)) });
  }
}
