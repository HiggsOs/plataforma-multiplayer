// Interpolación para lo que llega por red: dibuja "un poquito en el pasado" mezclando entre las dos muestras
// que rodean ese momento, así mensajes que llegan a saltos o a tirones se ven como movimiento continuo.
//
// Para que ese "poquito" sea lo más chico posible:
//  - Cada muestra trae la hora en que se envió (reloj del que la manda). Con eso las muestras quedan
//    espaciadas como se enviaron, no como llegaron: los tirones de la red no se notan.
//  - El retraso se ajusta solo por cada emisor: el intervalo entre mensajes + lo irregular que viene llegando.
//    Con red buena son ~20-40 ms; si la red se pone irregular, sube para seguir viéndose suave.

export class Interpolator {
  constructor({ snapDist = 4 * 32, minDelay = 0.017, maxDelay = 0.15, maxExtrapolate = 0.05 } = {}) {
    Object.assign(this, { snapDist, minDelay, maxDelay, maxExtrapolate });
    this.buf = new Map();      // clave -> { src, s: [{ t, x, y }] }   (t = hora del emisor)
    this.clocks = new Map();   // emisor -> { off, jit, gap, last, play, now }
  }

  // Aprende del emisor: diferencia de relojes, cada cuánto manda y qué tan irregular llega
  clock(src, now, sent) {
    const o = now - sent;   // retraso de la red + diferencia entre relojes
    let c = this.clocks.get(src);
    if (!c || Math.abs(o - c.off) > 1) {   // emisor nuevo, o reinició su reloj (cambio de mundo)
      this.clocks.set(src, { off: o, jit: 0, gap: 1 / 60, last: sent, play: null, now, wmin: o, wstart: sent });
    } else if (sent > c.last) {
      const d = sent - c.last;
      // El mensaje más rápido marca la referencia. Si en el último segundo ninguno llegó tan rápido
      // (el emisor se trabó, o la ruta de red cambió), la referencia se mueve a lo nuevo.
      c.off = Math.min(o, c.off); c.wmin = Math.min(c.wmin, o);
      if (sent - c.wstart > 1) { if (c.wmin > c.off + 0.01) { c.jit = Math.max(0, c.jit - (c.wmin - c.off)); c.off = c.wmin; } c.wmin = Infinity; c.wstart = sent; }
      c.jit = Math.max(o - c.off, c.jit * 0.995);         // lo más tarde que viene llegando un mensaje
      c.gap += (Math.min(d, 0.25) - c.gap) * 0.1;         // cada cuánto manda
      c.last = sent;
    }
  }

  delayOf(c) { return Math.max(this.minDelay, Math.min(this.maxDelay, c.gap + c.jit + 0.004)); }

  // Hora del emisor que se dibuja ahora. Avanza al ritmo del reloj local y se corrige de a poco
  // (hasta 10% más rápido o más lento), así un cambio de retraso nunca se ve como un salto.
  advance(now) {
    for (const c of this.clocks.values()) {
      const target = now - c.off - this.delayOf(c), dt = now - c.now;
      c.now = now;
      if (c.play === null || Math.abs(target - c.play) > 0.25) { c.play = target; continue; }
      c.play += dt + Math.max(-dt * 0.1, Math.min(dt * 0.1, target - c.play - dt));
    }
  }

  // now: hora local; sent: hora del emisor al enviarlo (por defecto, ahora); src: quién lo envía
  push(key, x, y, now, sent = now, src = key) {
    this.clock(src, now, sent);
    let e = this.buf.get(key);
    if (!e) this.buf.set(key, e = { src, s: [] });
    e.src = src;
    const b = e.s, last = b[b.length - 1];
    if (last && sent <= last.t && last.t - sent < 1) return;   // llegó tarde o repetido: ya hay uno más nuevo
    if (last && (sent < last.t || Math.hypot(x - last.x, y - last.y) > this.snapDist)) b.length = 0;   // reloj nuevo o teletransporte: no deslizar
    b.push({ t: sent, x, y });
    while (b.length > 2 && b[1].t < sent - 1) b.shift();
  }

  sample(key) {
    const e = this.buf.get(key), b = e?.s, t = this.clocks.get(e?.src)?.play;
    if (!b?.length) return null;
    if (t == null || t <= b[0].t) return b[0];
    for (let i = b.length - 1; i > 0; i--) {
      const a = b[i - 1], c = b[i];
      if (t < a.t) continue;
      if (t >= c.t) {   // se acabaron las muestras: seguir un instante con la última velocidad y después esperar
        const k = Math.min(t - c.t, this.maxExtrapolate) / (c.t - a.t);
        return { x: c.x + (c.x - a.x) * k, y: c.y + (c.y - a.y) * k };
      }
      const k = (t - a.t) / (c.t - a.t);
      return { x: a.x + (c.x - a.x) * k, y: a.y + (c.y - a.y) * k };
    }
    return b[b.length - 1];
  }

  // Aplica la posición suavizada a cada objeto (rx/ry: sólo para dibujar; la física sigue usando x/y)
  smooth(list, keyOf, now) {
    if (now !== this.lastNow) { this.lastNow = now; this.advance(now); }
    const alive = new Set();
    for (const o of list) {
      const k = keyOf(o), s = this.sample(k);
      alive.add(k);
      if (s) { o.rx = s.x; o.ry = s.y; }
    }
    for (const k of this.buf.keys()) if (!alive.has(k)) this.buf.delete(k);   // olvidar lo que ya no existe
  }
}
