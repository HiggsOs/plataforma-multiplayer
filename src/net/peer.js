// Conexión directa con otra máquina de la sala (WebRTC DataChannel).
// Dos canales: uno confiable y en orden (lista, efectos, órdenes) y uno rápido que no reintenta
// (estado de personajes y fotos del mundo: si uno se pierde, el siguiente llega enseguida y es más nuevo).
// state: 'connecting' → 'direct' (anda) o 'server' (no se pudo: los mensajes siguen por el servidor)
const FAST = new Set(['me', 'snap']);
const TIMEOUT = 8000;

export class Peer {
  state = 'connecting';
  pending = [];   // candidatos que llegan antes que la descripción del otro

  constructor({ RTC, iceServers, initiator, signal, onMessage, onState }) {
    Object.assign(this, { signalOut: signal, onState });
    try {
      const pc = this.pc = new RTC({ iceServers });
      this.rel = pc.createDataChannel('rel', { negotiated: true, id: 0 });
      this.fast = pc.createDataChannel('fast', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
      for (const ch of [this.rel, this.fast]) {
        ch.onmessage = e => { let d; try { d = JSON.parse(e.data); } catch { return; } onMessage(d); };
        ch.onopen = ch.onclose = () => this.update();
      }
      pc.onicecandidate = e => e.candidate && signal({ cand: e.candidate.toJSON() });
      pc.onconnectionstatechange = () => this.update();
    } catch { this.fail(); return; }
    this.timer = setTimeout(() => this.state === 'connecting' && this.fail(), TIMEOUT);
    if (initiator) this.describe();
  }

  async describe() {
    try {
      await this.pc.setLocalDescription();
      this.signalOut({ sdp: this.pc.localDescription.toJSON() });
    } catch { this.fail(); }
  }

  // Mensaje de presentación del otro (llega por el servidor)
  async signal({ sdp, cand }) {
    if (this.state === 'server') return;
    try {
      if (sdp) {
        await this.pc.setRemoteDescription(sdp);
        for (const c of this.pending.splice(0)) await this.pc.addIceCandidate(c).catch(() => {});
        if (sdp.type === 'offer') await this.describe();
      } else if (cand) {
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(cand); else this.pending.push(cand);
      }
    } catch { /* un candidato que no sirve se ignora; si no conecta, vence el tiempo */ }
  }

  update() {
    if (this.state === 'server') return;
    const open = this.rel.readyState === 'open' && this.fast.readyState === 'open';
    if (open) {
      if (this.state !== 'direct') { this.state = 'direct'; clearTimeout(this.timer); this.onState(); }
    } else if (this.state === 'direct' || ['failed', 'closed'].includes(this.pc.connectionState)) this.fail();
  }

  // true si se envió (o se descartó a propósito); false si hay que mandarlo por el servidor
  send(data) {
    if (this.state !== 'direct') return false;
    const fast = FAST.has(data.k), ch = fast ? this.fast : this.rel;
    if (fast && ch.bufferedAmount > 64 * 1024) return true;   // Wi-Fi trabada: descartar estados viejos, ya vendrán nuevos
    try { ch.send(JSON.stringify(data)); return true; } catch { this.fail(); return false; }
  }

  fail() {
    if (this.state === 'server') return;
    this.state = 'server';
    this.close();
    this.onState?.();
  }

  close() {
    clearTimeout(this.timer);
    try { this.pc?.close(); } catch { /* ya cerrada */ }
    if (this.state !== 'server') this.state = 'server';
  }
}
