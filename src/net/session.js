// Sesión de sala en línea, con predicción local:
//  - Cada máquina simula SUS personajes (los controles responden al instante) y envía su estado a TODOS
//    (directo, sin esperar a la foto del anfitrión: así cada uno ve a los demás con un solo viaje por la red).
//  - El anfitrión simula el resto del mundo (enemigos, monedas, poderes, portales, meta) y manda fotos a todos.
//  - Si el mundo afecta al personaje de un invitado (pisar enemigo, golpe, poder, orbe, portal), el anfitrión
//    le manda un "patch" y la máquina del invitado lo aplica.
// Cada máquina puede aportar varios jugadores locales (teclado, mandos); el total de la sala es 4.
import { CHARACTERS } from '../game/player.js';
import { POWERS } from '../game/powers.js';
import { takeSnapshot } from './sync.js';
import { Interpolator } from './interp.js';

const MAX_PLAYERS = 4;
// Estado del personaje que manda el invitado (lo que su máquina simula)
export const OWN_FIELDS = ['x', 'y', 'vx', 'vy', 'facing', 'squash', 'dead', 'invuln', 'power', 'gdir', 'onGround', 'gliding', 'dashing', 'pounding', 'prevBottom', 'prevTop'];
const NO_INPUT = { held: {}, pressed: {} };
// Por el canal rápido los mensajes pueden llegar desordenados: se descarta uno más viejo que el último visto
// (salvo un salto grande hacia atrás: el otro empezó un mundo nuevo y su reloj volvió a 0)
export const fresh = (last, key, ts) => {
  const p = last.get(key);
  if (p != null && ts <= p && p - ts < 1) return false;
  last.set(key, ts); return true;
};
const validState = d => Array.isArray(d.s) && d.s.length === OWN_FIELDS.length && Number.isFinite(d.s[0]) && Number.isFinite(d.s[1]) && Number.isFinite(d.ts);

export class RoomSession {
  constructor(app, net, { code, name, isPublic, isHost, playerName }) {
    Object.assign(this, { app, net, code, name, isPublic, isHost, playerName });
    this.mine = [];          // mis jugadores locales: [{ device, char }]
    this.peers = new Map();  // (anfitrión) id -> { name, players }
    this.roster = [];        // todos: [{ slot, owner, name, char, device }]
    this.remoteState = new Map(); // (anfitrión) slot -> último estado recibido de ese invitado
    this.ui = {};            // la escena actual pone aquí sus reacciones: roster, start, load, snap, lobby, closed
    this.world = null; this.frame = 0;
    const emit = (k, ...a) => this.ui[k]?.(...a);

    net.on('closed', () => emit('closed', 'El anfitrión cerró la sala'));
    net.on('disconnect', () => emit('closed', 'Se perdió la conexión con el servidor'));
    if (isHost) {
      net.on('peer-join', m => { this.peers.set(m.id, { name: m.name, players: [] }); this.rebuild(); });
      net.on('peer-leave', m => {
        this.peers.delete(m.id);
        if (!this.world) return this.rebuild();
        for (const r of this.roster) {   // en plena partida: sus jugadores desaparecen; la sala se reordena al volver
          if (r.owner === m.id) Object.assign(this.world.players[r.slot], { dead: true, respawnT: Infinity, gone: true });
        }
      });
      net.onMsg('mine', (d, from) => {
        const peer = this.peers.get(from);
        if (!peer || !Array.isArray(d.players)) return;
        peer.players = d.players.slice(0, MAX_PLAYERS).map(p => ({ device: String(p.device).slice(0, 8), char: Math.abs(p.char | 0) % CHARACTERS.length }));
        if (!this.world) this.rebuild();
      });
      const owns = (d, from) => this.world && this.roster[d.slot]?.owner === from && this.world.players[d.slot];
      net.onMsg('me', (d, from) => {   // estado del personaje de un invitado: sólo de los suyos
        if (!owns(d, from) || !validState(d) || !fresh(this.lastMe, d.slot, d.ts)) return;
        this.remoteState.set(d.slot, d.s);
        this.interp?.push(d.slot, d.s[0], d.s[1], this.world.t, d.ts, from);
      });
      net.onMsg('switch', (d, from) => { if (this.world && this.peers.has(from)) this.world.toggleColors(); });   // un invitado golpeó un interruptor
      net.onMsg('shoot', (d, from) => {   // el invitado usó su poder: el proyectil lo crea el anfitrión
        const p = owns(d, from), pw = POWERS[p?.power];
        if (!pw?.shoot || p.dead || this.world.entities.filter(e => e.owner === p).length >= pw.maxShots) return;
        this.world.add(pw.shoot, p.x + p.w / 2 + p.facing * 12, p.y + p.h / 2, { dir: p.facing, owner: p });
      });
    } else {
      // Órdenes: sólo del anfitrión (el servidor marca quién lo mandó)
      const fromHost = (k, fn) => net.onMsg(k, (d, from, host) => host && fn(d));
      fromHost('roster', d => { this.roster = d.roster; emit('roster'); });
      fromHost('start', d => { this.roster = d.roster; emit('start', d); });
      for (const k of ['load', 'snap', 'lobby', 'patch']) fromHost(k, d => emit(k, d));
      // Estado de los personajes de los demás (anfitrión u otro invitado), directo de quien los simula
      net.onMsg('me', (d, from) => {
        const r = this.roster[d?.slot];
        if (r && r.owner === from && !this.isMine(r) && validState(d)) emit('me', d);
      });
    }
  }

  get me() { return this.net.id; }
  isMine(r) { return r.owner === this.me; }

  setMine(list) {
    this.mine = list;
    if (this.isHost) this.rebuild();
    else this.net.toHost({ k: 'mine', players: list.map(({ device, char }) => ({ device, char })) });
  }

  // (anfitrión) arma la lista de jugadores de la sala y la envía a todos
  rebuild() {
    const all = [
      ...this.mine.map(m => ({ owner: this.me, name: this.playerName, ...m })),
      ...[...this.peers].flatMap(([id, p]) => p.players.map(pl => ({ owner: id, name: p.name, ...pl }))),
    ];
    this.roster = all.slice(0, MAX_PLAYERS).map((r, slot) => ({ ...r, slot }));
    this.net.to('all', { k: 'roster', roster: this.roster });
    this.ui.roster?.();
  }

  // (anfitrión) empieza: avisa a todos y devuelve las opciones para la escena de juego normal
  startAsHost(levels, index) {
    this.remoteState.clear();
    this.net.send({ t: 'state', playing: true });
    this.net.to('all', { k: 'start', levels, index, roster: this.roster });
    const app = this.app;
    return {
      levels, index,
      players: this.roster.map(r => ({ char: r.char, name: r.name, device: r.device, remote: !this.isMine(r) })),
      input: {
        keyPressed: k => app.input.keyPressed(k),
        ctrl: dev => this.roster.some(r => this.isMine(r) && r.device === dev) ? app.input.ctrl(dev) : NO_INPUT,
        step: () => this.applyRemoteStates(),
      },
      onLoad: (i, w) => {
        this.world = w; w.fx = []; this.remoteState.clear(); this.lastMe = new Map(); this.interp = new Interpolator();
        const tell = (p, patch) => this.net.to(this.roster[p.slot].owner, { k: 'patch', slot: p.slot, patch });
        w.onRemotePatch = tell;
        w.onRemoteHurt = (p, force) => tell(p, { hurt: force ? 2 : 1 });
        this.net.to('all', { k: 'load', index: i });
      },
      afterTick: w => {
        this.interp.smooth(w.players.filter(p => p.remote), p => p.slot, w.t);   // invitados: dibujados suaves
        this.sendState(w);                                                       // mis personajes: a todos, cada paso
        if (++this.frame % 2 === 0) this.net.to('all', takeSnapshot(w));
      },
      back: () => this.backToRoom(),
    };
  }

  // (anfitrión) copia al mundo el último estado que mandó cada invitado
  applyRemoteStates() {
    const w = this.world;
    if (!w) return;
    for (const [slot, vals] of this.remoteState) {
      const p = w.players[slot];
      if (!p || p.gone) continue;
      const wasDead = p.dead;
      OWN_FIELDS.forEach((f, i) => { p[f] = vals[i]; });
      if (!wasDead && p.dead) { w.deaths++; w.burst(p.x + p.w / 2, p.y + p.h / 2, p.color, 16); }   // murió en su máquina
    }
    this.remoteState.clear();
  }

  // (anfitrión) termina la partida y vuelven todos a la sala
  backToRoom() {
    this.world = null;
    this.net.send({ t: 'state', playing: false });
    this.net.to('all', { k: 'lobby' });
    this.rebuild();
    this.app.go('room');
  }

  // Envía a todos el estado de mis personajes (cada paso), con la hora para interpolar
  sendState(world) {
    const ts = Math.round(world.t * 1000) / 1000;
    for (const r of this.roster) {
      const p = this.isMine(r) && world.players[r.slot];
      if (p) this.net.to('all', { k: 'me', slot: r.slot, ts, s: OWN_FIELDS.map(f => typeof p[f] === 'number' ? Math.round(p[f] * 100) / 100 : p[f]) });
    }
  }

  leave() { this.ui = {}; this.net.send({ t: 'leave' }); this.net.close(); this.app.netSession = null; }
}
