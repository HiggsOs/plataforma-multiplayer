// Registro de tiles: TODO lo de un tile (propiedades, comportamiento y dibujo) vive en una entrada.
// Para añadir un tile nuevo basta con agregar una línea aquí: el editor y el juego lo recogen solos.
export const T = 32;

const block = (base, top) => (ctx, x, y, i = {}) => {
  ctx.fillStyle = base; ctx.fillRect(x, y, T, T);
  if (!i.level || !i.level.def(i.tx, i.ty - 1).solid) { ctx.fillStyle = top; ctx.fillRect(x, y, T, 6); }
  ctx.strokeStyle = 'rgba(0,0,0,.2)'; ctx.strokeRect(x + .5, y + .5, T - 1, T - 1);
};

const spikes = (ctx, x, y) => {
  ctx.fillStyle = '#e5484d'; ctx.beginPath();
  for (let i = 0; i < 3; i++) { const bx = x + i * T / 3; ctx.moveTo(bx, y + T); ctx.lineTo(bx + T / 6, y + T * .4); ctx.lineTo(bx + T / 3, y + T); }
  ctx.fill();
};

// Cinta transportadora: bloque con flechas que avanzan
const belt = dir => (ctx, x, y, i = {}) => {
  ctx.fillStyle = '#343a40'; ctx.fillRect(x, y, T, T);
  ctx.fillStyle = '#495057'; ctx.fillRect(x, y, T, 8);
  ctx.fillStyle = '#ffd43b';
  const o = (((i.t ?? 0) * 40 * dir) % 16 + 16) % 16;
  for (let k = -1; k < 3; k++) {
    const cx = x + k * 16 + o;
    if (cx < x - 2 || cx > x + T - 6) continue;
    ctx.beginPath(); ctx.moveTo(cx + (dir > 0 ? 6 : 0), y + 4); ctx.lineTo(cx + (dir > 0 ? 0 : 6), y + 1); ctx.lineTo(cx + (dir > 0 ? 0 : 6), y + 7); ctx.fill();
  }
  ctx.fillStyle = '#868e96'; ctx.beginPath(); ctx.arc(x + 8, y + 20, 5, 0, 7); ctx.arc(x + 24, y + 20, 5, 0, 7); ctx.fill();
};

// Bloques de color: el interruptor alterna cuál de los dos colores es sólido
const COLORS = { r: ['#e03131', '#ff8787'], b: ['#1971c2', '#74c0fc'] };
const colorBlock = (c, on) => (ctx, x, y) => {
  const [dark, light] = COLORS[c];
  if (on) { block(dark, light)(ctx, x, y); ctx.fillStyle = '#fff4'; ctx.fillRect(x + 11, y + 11, 10, 10); return; }
  ctx.strokeStyle = light; ctx.setLineDash([4, 4]); ctx.lineWidth = 2; ctx.strokeRect(x + 2, y + 2, T - 4, T - 4); ctx.setLineDash([]); ctx.lineWidth = 1;
};
const switchBlock = blueOn => (ctx, x, y) => {
  block('#495057', '#868e96')(ctx, x, y);
  const [dark, light] = COLORS[blueOn ? 'b' : 'r'];
  ctx.fillStyle = dark; ctx.fillRect(x + 6, y + 8, T - 12, T - 14);
  ctx.fillStyle = light; ctx.font = 'bold 18px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', x + T / 2, y + T / 2 + 2);
};
const hitSwitch = (w, tx, ty, b, side) => {   // se activa al golpearlo con la cabeza
  if (b.kind === 'player' && side === ((b.gdir ?? 1) > 0 ? 'bottom' : 'top')) w.toggleColors?.();
};

// Líquidos: superficie ondulada sólo arriba (si encima no hay más del mismo líquido)
const liquid = (dark, light, ch) => (ctx, x, y, i = {}) => {
  const t = i.t ?? 0, surface = !i.level || i.level.get(i.tx, i.ty - 1) !== ch, top = surface ? 8 : 0;
  ctx.fillStyle = dark; ctx.fillRect(x, y + top, T, T - top);
  if (!surface) return;
  ctx.fillStyle = light; ctx.beginPath(); ctx.moveTo(x, y + T);
  for (let k = 0; k <= 8; k++) ctx.lineTo(x + k * 4, y + 8 + Math.sin(t * 4 + (x + k * 4) * 0.25) * 2);
  ctx.lineTo(x + T, y + T); ctx.lineTo(x + T, y + 13); ctx.lineTo(x, y + 13); ctx.fill();
  ctx.fillStyle = dark; ctx.fillRect(x, y + 13, T, T - 13);
  ctx.fillStyle = light; const bub = (t * 0.8 + x * 0.013) % 1;   // burbuja
  ctx.beginPath(); ctx.arc(x + 10 + (x % 12), y + T - bub * 18, 2, 0, 7); ctx.fill();
};

// Ventilador: sopla hacia la cara de su rotación (0 arriba). El viento lo calcula world.blow
const fanDraw = (ctx, x, y, i = {}) => {
  block('#495057', '#6c757d')(ctx, x, y);
  ctx.fillStyle = '#212529'; ctx.fillRect(x + 3, y + 3, T - 6, 6);   // rejilla (lado que sopla)
  const a = (i.t ?? 0) * 20, cx = x + T / 2, cy = y + 19;
  ctx.fillStyle = '#ced4da';
  for (let k = 0; k < 3; k++) { const b = a + k * 2.09; ctx.beginPath(); ctx.ellipse(cx + Math.cos(b) * 5, cy + Math.sin(b) * 5, 6, 3, b, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(cx, cy, 2.5, 0, 7); ctx.fill();
};

// Tabla de la plataforma móvil (también la dibuja la entidad en juego)
export const plank = (ctx, x, y, w) => {
  ctx.fillStyle = '#5c7cfa'; ctx.fillRect(x, y, w, 12);
  ctx.fillStyle = '#91a7ff'; ctx.fillRect(x, y, w, 3);
  ctx.fillStyle = '#364fc7'; for (let bx = x + 6; bx < x + w; bx += T) ctx.fillRect(bx, y + 5, 3, 3), ctx.fillRect(bx + T - 15, y + 5, 3, 3);
};

export const TILES = {
  '.': { name: 'Borrar', draw(ctx, x, y) {
    ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(x + 8, y + 8); ctx.lineTo(x + 24, y + 24); ctx.moveTo(x + 24, y + 8); ctx.lineTo(x + 8, y + 24);
    ctx.stroke(); ctx.lineWidth = 1;
  } },
  '#': { name: 'Suelo', solid: true, draw: block('#4c5a80', '#6ee7a0') },
  '=': { name: 'Plataforma atravesable (sólida sólo del lado de la tabla; gírala; ↓ para soltarte)', oneway: true, rotates: true, draw(ctx, x, y) {
    ctx.fillStyle = '#c08a4a'; ctx.fillRect(x, y, T, 9);
    ctx.fillStyle = '#8a5f2e'; ctx.fillRect(x + 4, y + 9, 4, 6); ctx.fillRect(x + T - 8, y + 9, 4, 6);
  } },
  '~': { name: 'Hielo (resbala)', solid: true, friction: 0.12, draw: block('#74c0fc', '#e7f5ff') },
  'x': { name: 'Bloque frágil (se cae al pisarlo)', solid: true, onStand: (w, tx, ty) => w.crumble(tx, ty), draw(ctx, x, y, i = {}) {
    const j = i.shaking ? (Math.random() - .5) * 4 : 0;
    block('#b07d56', '#d9a77e')(ctx, x + j, y);
    ctx.strokeStyle = '#5c3b22'; ctx.beginPath();
    ctx.moveTo(x + j + 6, y + 10); ctx.lineTo(x + j + 16, y + 18); ctx.lineTo(x + j + 12, y + 28);
    ctx.moveTo(x + j + 16, y + 18); ctx.lineTo(x + j + 26, y + 13); ctx.stroke();
  } },
  '^': { name: 'Pinchos (gíralos)', hurt: true, rotates: true, hitbox: [3, 14, 26, 18], draw: spikes },
  's': { name: 'Resorte (gíralo para impulsar en otra dirección)', solid: true, rotates: true, onHit(w, tx, ty, b, side) {
    if (side !== ['top', 'right', 'bottom', 'left'][w.level.rot(tx, ty)]) return;   // sólo impulsa desde su cara
    const LAUNCH = { top: [0, -1140], bottom: [0, 1140], left: [-900, -250], right: [900, -250] }[side];
    const g = b.gdir ?? 1;
    if (LAUNCH[0]) { b.vx = LAUNCH[0]; b.vy = LAUNCH[1] * g; b.lockT = 0.3; } else b.vy = LAUNCH[1];
    Object.assign(b, { onGround: false, jumping: false, pounding: false });
    w.burst(tx * T + T / 2, ty * T + T / 2, '#ffd43b', 6);
  }, draw(ctx, x, y) {
    ctx.fillStyle = '#495057'; ctx.fillRect(x + 2, y + 22, T - 4, 10);
    ctx.fillStyle = '#ffd43b'; ctx.fillRect(x + 4, y + 4, T - 8, 8);
    ctx.strokeStyle = '#ffd43b'; ctx.lineWidth = 3; ctx.beginPath();
    ctx.moveTo(x + 8, y + 12); ctx.lineTo(x + 24, y + 16); ctx.lineTo(x + 8, y + 19); ctx.lineTo(x + 24, y + 22); ctx.stroke(); ctx.lineWidth = 1;
  } },
  '>': { name: 'Cinta transportadora → (arrastra a quien está encima)', solid: true, conveyor: 170, draw: belt(1) },
  '<': { name: 'Cinta transportadora ← (arrastra a quien está encima)', solid: true, conveyor: -170, draw: belt(-1) },
  '!': { name: 'Interruptor (golpéalo con la cabeza: alterna bloques rojos y azules)', solid: true, switch: true, onHit: hitSwitch, draw: switchBlock(false) },
  'r': { name: 'Bloque rojo (sólido al empezar; el interruptor lo apaga)', solid: true, color: 'r', draw: colorBlock('r', true) },
  'b': { name: 'Bloque azul (aparece al activar el interruptor)', color: 'b', draw: colorBlock('b', false) },
  'f': { name: 'Ventilador (gíralo para elegir hacia dónde sopla)', solid: true, rotates: true, fan: true, draw: fanDraw },
  'l': { name: 'Lava (mata al tocarla, aunque tengas poder)', hurt: true, deadly: true, hitbox: [0, 10, 32, 22], draw: liquid('#c92a2a', '#ff922b', 'l') },
  'a': { name: 'Ácido (hace daño y te escupe; el hielo lo congela un rato)', hurt: true, bounce: 640, acid: true, hitbox: [0, 10, 32, 22], draw: liquid('#2b8a3e', '#94d82d', 'a') },
  // Estados internos (no aparecen en el editor): bloques de color cambiados, interruptor en azul, ácido congelado
  'ŕ': { name: 'Bloque rojo apagado', hidden: true, color: 'r', draw: colorBlock('r', false) },
  'ḃ': { name: 'Bloque azul encendido', hidden: true, solid: true, color: 'b', draw: colorBlock('b', true) },
  '¡': { name: 'Interruptor (azul)', hidden: true, solid: true, switch: true, onHit: hitSwitch, draw: switchBlock(true) },
  'ä': { name: 'Ácido congelado', hidden: true, solid: true, draw(ctx, x, y, i = {}) {
    if (i.thawing && Math.floor((i.t ?? 0) * 10) % 2) return liquid('#2b8a3e', '#94d82d', 'a')(ctx, x, y, i);   // parpadea antes de derretirse
    block('#8ce99a', '#e6fcf5')(ctx, x, y);
    ctx.strokeStyle = '#fff8'; ctx.beginPath(); ctx.moveTo(x + 6, y + 12); ctx.lineTo(x + 14, y + 20); ctx.moveTo(x + 20, y + 10); ctx.lineTo(x + 26, y + 16); ctx.stroke();
  } },
  'P': { name: 'Inicio de jugadores', spawn: true, draw(ctx, x, y) {
    ctx.strokeStyle = '#fff'; ctx.setLineDash([4, 3]); ctx.strokeRect(x + 5, y + 4, T - 10, T - 4); ctx.setLineDash([]);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('P', x + T / 2, y + T / 2 + 2);
  } },
  // Tiles que en juego se convierten en entidades (ver entities.js)
  'o': { name: 'Moneda', entity: 'coin' },
  'e': { name: 'Enemigo caminante (empieza hacia la izquierda)', entity: 'walker' },
  'E': { name: 'Enemigo caminante → (empieza hacia la derecha)', entity: 'walker', dir: 1 },
  'D': { name: 'Orbe: doble salto', entity: 'orb', ability: 'doubleJump' },
  'W': { name: 'Orbe: salto de pared', entity: 'orb', ability: 'wallJump' },
  'F': { name: 'Poder: fuego (dispara bolas de fuego)', entity: 'powerup', power: 'fire' },
  'I': { name: 'Poder: hielo (congela enemigos)', entity: 'powerup', power: 'ice' },
  'L': { name: 'Poder: luna (gravedad baja)', entity: 'powerup', power: 'moon' },
  'M': { name: 'Plataforma móvil (gírala para elegir la dirección; varias seguidas forman una más larga)', entity: 'mover', rotates: true, drawsRot: true, draw(ctx, x, y, i = {}) {
    plank(ctx, x, y, T);
    const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][i.rot ?? 0], cx = x + T / 2, cy = y + 20;   // flecha: hacia dónde arranca
    ctx.fillStyle = '#fff'; ctx.beginPath();
    ctx.moveTo(cx + dx * 9, cy + dy * 9); ctx.lineTo(cx - dx * 3 - dy * 6, cy - dy * 3 + dx * 6); ctx.lineTo(cx - dx * 3 + dy * 6, cy - dy * 3 - dx * 6); ctx.fill();
  } },
  'Z': { name: 'Sierra móvil (gírala para cambiar su dirección)', entity: 'saw', rotates: true },
  'z': { name: 'Sierra fija', entity: 'saw', fixed: true },
  'R': { name: 'Dron vigilante (dispara si te ve)', entity: 'drone' },
  'h': { name: 'Fantasma (despierta al acercarte; atraviesa paredes y te persigue; se queda quieto si lo miras)', entity: 'ghost' },
  'm': { name: 'Topo (salta del agujero al acercarte y te lanza un pico; en el aire se puede pisar; aplasta a su lado para sacarlo mareado)', entity: 'mole' },
  'K': { name: 'Cañón (gíralo para apuntar; sus balas se pueden pisar)', entity: 'cannon', keep: true, solid: true, rotates: true, draw(ctx, x, y) {
    ctx.fillStyle = '#495057'; ctx.fillRect(x + 1, y + 14, T - 2, T - 14);   // base
    ctx.fillStyle = '#343a40'; ctx.beginPath(); ctx.arc(x + T / 2, y + 18, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(x + 9, y, 14, 18);   // cañón apuntando hacia arriba (rotación 0)
    ctx.fillStyle = '#212529'; ctx.fillRect(x + 7, y, 18, 5);
    ctx.fillStyle = '#ff6b6b'; ctx.fillRect(x + 4, y + T - 6, T - 8, 3);
  } },
  'V': { name: 'Portal de gravedad (la invierte)', entity: 'portal', tall: true },
  'C': { name: 'Checkpoint', entity: 'checkpoint', tall: true },
  'G': { name: 'Meta', entity: 'goal', tall: true },
};
