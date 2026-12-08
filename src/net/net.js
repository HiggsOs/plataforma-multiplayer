// Conexión al servidor de salas. Eventos del servidor: net.on('created' | 'joined' | 'rooms' | 'error' | ...).
// Mensajes entre jugadores (reenviados por la sala): net.onMsg('snap' | 'in' | ...), net.toHost(data), net.to('all' | id, data)
export function serverUrl() {
  const custom = new URLSearchParams(globalThis.location?.search).get('server');   // ?server=wss://... si el juego está en otro hosting
  return custom || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}

export function connect(url = serverUrl(), WS = globalThis.WebSocket) {
  return new Promise((resolve, reject) => {
    const ws = new WS(url), handlers = {};
    const emit = (k, ...args) => handlers[k]?.forEach(f => f(...args));
    const net = {
      id: null,
      send: m => ws.readyState === 1 && ws.send(JSON.stringify(m)),
      to: (to, data) => net.send({ t: 'relay', to, data }),
      toHost: data => net.send({ t: 'relay', data }),
      on(k, fn) { (handlers[k] ??= new Set()).add(fn); return () => handlers[k].delete(fn); },
      onMsg: (k, fn) => net.on('@' + k, fn),
      close: () => ws.close(),
    };
    ws.onmessage = e => {
      let m; try { m = JSON.parse(e.data); } catch { return; }
      if (m.t === 'welcome') { net.id = m.id; return resolve(net); }
      if (m.t === 'relay') return m.data?.k && emit('@' + m.data.k, m.data, m.from, !!m.host);
      emit(m.t, m);
    };
    ws.onerror = () => reject(new Error('No se pudo conectar al servidor de salas'));
    ws.onclose = () => emit('disconnect');
  });
}
