// Conexión al servidor de salas. Eventos del servidor: net.on('created' | 'joined' | 'rooms' | 'error' | ...).
// Mensajes entre jugadores: net.onMsg('snap' | 'me' | ...), net.toHost(data), net.to('all' | id, data)
//
// Conexión directa (WebRTC): dentro de una sala, cada máquina intenta conectarse DIRECTO con las demás.
// Si están en la misma red (la misma Wi-Fi), los mensajes van de un celular al otro sin pasar por el
// servidor: casi sin retraso. El servidor sólo se usa para presentarlos (señalización) y, si la conexión
// directa no se logra (redes distintas, Wi-Fi que aísla a los dispositivos), todo sigue por el servidor.
import { Peer } from './peer.js';

export function serverUrl() {
  const custom = new URLSearchParams(globalThis.location?.search).get('server');   // ?server=wss://... si el juego está en otro hosting
  return custom || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

// Servidores STUN opcionales (?stun=stun:host:puerto) para conexión directa entre redes distintas.
// Sin STUN sólo se conectan directo los que están en la misma red, que es el caso que importa.
const iceServers = () => {
  const s = new URLSearchParams(globalThis.location?.search).get('stun');
  return s ? s.split(',').map(urls => ({ urls })) : [];
};

export function connect(url = serverUrl(), WS = globalThis.WebSocket, RTC = globalThis.RTCPeerConnection) {
  return new Promise((resolve, reject) => {
    const ws = new WS(url), handlers = {}, peers = new Map();
    const emit = (k, ...args) => handlers[k]?.forEach(f => f(...args));
    const wsSend = m => ws.readyState === 1 && ws.send(JSON.stringify(m));
    const relay = (to, data) => wsSend({ t: 'relay', to, data });
    const deliver = (data, from, isHost) => data?.k && emit('@' + data.k, data, from, isHost);

    // Crea o cierra las conexiones directas según quiénes estén en la sala
    const syncPeers = () => {
      const want = new Set(net.members.filter(id => id !== net.id));
      for (const [id, p] of peers) if (!want.has(id)) { p.close(); peers.delete(id); }
      if (!RTC) return;
      for (const id of want) if (!peers.has(id)) {
        peers.set(id, new Peer({
          RTC, iceServers: iceServers(), initiator: net.id < id,
          signal: data => relay(id, { k: 'rtc', ...data }),
          onMessage: data => deliver(data, id, id === net.hostId),
          onState: () => emit('link', id, net.linkTo(id)),
        }));
      }
    };

    const net = {
      id: null, hostId: null, members: [],
      send: wsSend,
      // A uno o a todos: directo donde hay conexión directa, por el servidor al resto
      to(to, data) {
        const targets = to === 'all' ? net.members.filter(id => id !== net.id) : [to];
        const viaServer = targets.filter(id => !peers.get(id)?.send(data));
        if (to === 'all' && !net.members.length) return relay('all', data);   // todavía no sabemos quiénes están
        if (!viaServer.length) return;
        if (to === 'all' && viaServer.length === targets.length) relay('all', data);
        else for (const id of viaServer) relay(id, data);
      },
      toHost: data => net.hostId != null ? net.to(net.hostId, data) : relay(undefined, data),
      // 'direct' | 'connecting' | 'server' (para mostrarlo en la sala)
      linkTo: id => peers.get(id)?.state ?? 'server',
      on(k, fn) { (handlers[k] ??= new Set()).add(fn); return () => handlers[k].delete(fn); },
      onMsg: (k, fn) => net.on('@' + k, fn),
      close() { net.members = []; syncPeers(); ws.close(); },
    };

    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'welcome') { net.id = m.id; return resolve(net); }
      if (m.t === 'members') { net.hostId = m.host; net.members = m.ids; syncPeers(); return emit('members', m); }
      if (m.t === 'closed') { net.members = []; syncPeers(); }
      if (m.t === 'relay') {
        if (m.data?.k === 'rtc') return peers.get(m.from)?.signal(m.data);   // presentación para la conexión directa
        return deliver(m.data, m.from, !!m.host);
      }
      emit(m.t, m);
    };
    ws.onerror = () => reject(new Error('No se pudo conectar al servidor de salas'));
    ws.onclose = () => { net.members = []; syncPeers(); emit('disconnect'); };
  });
}
