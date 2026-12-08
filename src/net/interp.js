// Interpolación para lo que llega por red: guarda posiciones con su hora de llegada y dibuja
// "un poquito en el pasado" (delay), mezclando entre las dos muestras que rodean ese momento.
// Así 30 fotos por segundo (o mensajes que llegan a tirones) se ven como movimiento continuo.
export class Interpolator {
  constructor(delay = 0.1, snapDist = 4 * 32) {
    this.delay = delay;          // segundos de retraso visual (debe cubrir ~2-3 mensajes)
    this.snapDist = snapDist;    // un salto mayor que esto es un teletransporte (reaparecer, portal): no se desliza
    this.buf = new Map();
  }

  push(key, t, x, y) {
    let b = this.buf.get(key);
    if (!b) this.buf.set(key, b = []);
    const last = b[b.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) > this.snapDist) b.length = 0;
    if (last && t <= last.t) b.pop();   // dos mensajes en el mismo instante: vale el último
    b.push({ t, x, y });
    while (b.length > 2 && b[1].t < t - 1) b.shift();
  }

  sample(key, now) {
    const b = this.buf.get(key);
    if (!b?.length) return null;
    const t = now - this.delay;
    if (t <= b[0].t) return b[0];
    for (let i = b.length - 1; i > 0; i--) {
      const a = b[i - 1], c = b[i];
      if (t < a.t) continue;
      if (t >= c.t) return c;                       // nos quedamos sin muestras nuevas: espera en la última
      const k = (t - a.t) / (c.t - a.t);
      return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k };
    }
    return b[b.length - 1];
  }

  // Aplica la posición suavizada a cada objeto (rx/ry: sólo para dibujar; la física sigue usando x/y)
  smooth(list, keyOf, now) {
    const alive = new Set();
    for (const o of list) {
      const k = keyOf(o), s = this.sample(k, now);
      alive.add(k);
      if (s) { o.rx = s.x; o.ry = s.y; }
    }
    for (const k of this.buf.keys()) if (!alive.has(k)) this.buf.delete(k);   // olvidar lo que ya no existe
  }
}
