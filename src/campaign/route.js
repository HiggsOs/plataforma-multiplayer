import { districts, passages, marks, has } from './districts.js';

// Los decorados y las colisiones comparten el plano de cada muelle.
// Coordenadas en baldosas. El punto de guardado está al pie del último hito.
export const crew = [
  { name: 'Indar', skill: 'Escudo de choque', color: '#dc4932', eyes: '#ffb530', portrait: '12% 4%' },
  { name: 'Kaiku', skill: 'Pulsos de luz', color: '#278fe3', eyes: '#51edff', portrait: '43% 15%' },
  { name: 'Tsugu', skill: 'Llave de impacto', color: '#62a366', eyes: '#b6ff75', portrait: '70% 36%' },
  { name: 'Limen', skill: 'Onda de gravedad', color: '#a676d2', eyes: '#deb0ff', portrait: '97% 0%' },
];

export const docks = [
  [[0,10,16],[30,10,16],[48,9,5],[55,8,15],[73,10,6],[82,9,15],[97,10,28]],
  [[0,10,12],[14,11,14],[30,10,15],[47,9,6],[55,10,44],[101,9,7]],
];
export const bridge = [16,10,14];
const walkways = [
  [[30,7,4],[58,5,4],[83,6,4],[99,7,4],[111,7,4]],
  [[16,8,4],[30,4,4],[35,7,4],[56,7,4],[63,7,4],[68,4,4],[80,7,4],[92,7,4]],
];

export const stages = {
  bridge: { x: 14, y: 10, spawn: [3,10], task: 'Abre el puente de fase', time: '09:00', use: 'Puente' },
  lock: { x: 44, y: 10, spawn: [14,10], task: 'Lee la placa de la segunda nave', time: '07:00', use: 'Leer placa' },
  yard: { x: 67, y: 8, spawn: [44,10], task: 'Cruza el escudo del custodio', time: '06:00', auto: true },
  seal: { x: 94, y: 9, spawn: [67,8], task: 'Despeja la esclusa', time: '04:00', auto: true },
  witness: { x: 113, y: 7, spawn: [95,9], task: 'Rompe los dos anclajes del Testigo', time: '02:00', auto: true },
  box: { x: 122, y: 10, spawn: [116,10], task: 'Recupera la caja negra', time: '01:00', use: 'Caja negra' },
  clock: { x: 8, y: 10, spawn: [3,10], task: 'Enciende el reloj del puerto', use: 'Reloj' },
  robot: { x: 41, y: 10, spawn: [8,10], task: 'Encuentra a K-17 en el taller', use: 'K-17' },
  cell: { x: 31, y: 4, spawn: [40,10], task: 'Sube por la izquierda por la batería', use: 'Batería' },
  return: { x: 41, y: 10, spawn: [31,4], task: 'Devuelve la batería a K-17', use: 'Instalar' },
  beacon: { x: 70, y: 10, spawn: [41,10], task: 'Sigue la baliza de la cápsula civil', use: 'Baliza' },
  route: { x: 69, y: 4, spawn: [41,10], task: 'Sube al lector de navegación', use: 'Navegación' },
  prototype: { x: 87, y: 10, spawn: [72,10], task: 'Desarma al Prototipo', auto: true },
  radio: { x: 105, y: 9, spawn: [97,10], task: 'Conecta la antena de la ciudad', use: 'Transmitir' },
  end: { spawn: [105,9] },
};
export const initial = { step: 'bridge' };
export const saveKey = 'still-five.campaign.v1';

const order = Object.keys(stages);
const rank = step => order.indexOf(step === 'route' ? 'beacon' : step);
export const later = (step, previous) => rank(step) > rank(previous);
export const chapter = step => stages[step].time ? 0 : 1;
export const zoneWidth = zone => docks[zone].at(-1)[0] + docks[zone].at(-1)[2];
export const available = (save,link) => chapter(save.step)===chapter(link.at) &&
  !later(link.at,save.step) && (!link.seal || has(save,link.seal));

export function platforms({ step }) {
  const zone = chapter(step);
  return [...docks[zone], ...walkways[zone], ...(zone === 0 && later(step, 'bridge') ? [bridge] : [])];
}
export const isWalkway = segment => segment === bridge || walkways.some(group => group.includes(segment));

// Una compuerta por encuentro. Las dos esclusas de seguridad se abren solas
// cuando cesa la amenaza. Las demás esperan la acción en la consola.
export const doors = [
  [['lock',45,10], ['yard',69,8], ['seal',96,9], ['witness',117,10]],
  [['clock',11,10], ['robot',27,11], ['return',44,10], ['beacon',73,10], ['prototype',98,10]],
];

// tipo, objetivo que custodia, posición de reposo, límites del patrullaje.
export const posts = [
  [
    ['watch','bridge',10.7,10,6,13],
    ['gun','lock',40,10,35,42],
    ['shield','yard',64,8,56,67],
    ['watch','seal',87,9,83,91],
    ['gun','seal',93,9,89,94],
    ['pin','witness',101,10,101,101],
    ['pin','witness',113,7,113,113],
  ],
  [
    ['gun','robot',24,11,21,26],
    ['watch','robot',19,11,15,21],
    ['shield','beacon',61,10,56,65,'lunge'],
    ['gun','beacon',68,10,65,71],
    ['boss','prototype',88,10,78,95],
  ],
];

// Los respiraderos descargan en ciclos. El vapor previo y el silbido
// comparten el mismo reloj con la zona que causa daño.
export const vents = [
  [[51,9,3.25],[76,10,2.85]],
  [[36,7,3.45],[50,9,2.95]],
];

// Las dos épocas se pueden volver a recorrer al terminar. El progreso de
// historia sigue en «end». Cada año recuerda sus accesos y sus propios restos.
const lastStage=year=>year ? 'radio' : 'box';
export function revisit(save,year) {
  const p={step:lastStage(year),free:true,marks:save.marks,rescued:save.rescued,record:save.record,
    entry:save.visits?.[year] ?? (year ? 'grove0' : 'bazaar0'),
    fallen:year ? save.fallen : save.past};
  if (year) Object.assign(p,{anchor:save.anchor,k17:save.k17});
  return p;
}

export function remember(save,visit) {
  const year=chapter(visit.step);
  return {...save,marks:visit.marks,rescued:visit.rescued,record:visit.record,
    [year ? 'fallen' : 'past']:visit.fallen,visits:{...save.visits,[year]:visit.entry}};
}

function validEntry(save,key) {
  return passages.some(link=>available(save,link) && (key===link.id+'0' || key===link.id+'1'));
}

function wrecks(step,raw) {
  if (!raw) return;
  const result={},zone=chapter(step);
  function recover(id,a,b) {
    const x=raw[id];
    if (Number.isFinite(x) && x>=a && x<=b) result[id]=x;
  }
  posts[zone].forEach(([,guard,,,a,b],i)=>{
    if (!later(guard,step)) recover(i,a,b);
  });
  for (const [room,plan] of Object.entries(districts)) if (plan.zone===zone) {
    plan.posts?.forEach(([,,,a,b],i)=>recover(room+i,a,b));
  }
  if (Object.keys(result).length) return result;
}

export function readProgress() {
  try {
    const raw = JSON.parse(localStorage.getItem(saveKey));
    if (typeof raw?.step !== 'string' || !Object.hasOwn(stages,raw.step)) return initial;
    const p = { step: raw.step };
    if (Number.isInteger(raw.rescued) && raw.rescued>0 && raw.rescued<=7) p.rescued=raw.rescued;
    if (Number.isSafeInteger(raw.record) && raw.record>0) p.record=raw.record;
    if (chapter(p.step)) {
      if (!['civil','archive'].includes(raw.anchor)) return initial;
      p.anchor = raw.anchor;
      if (p.step === 'beacon' && p.anchor !== 'civil' || p.step === 'route' && p.anchor !== 'archive') return initial;
      if (later(p.step,'return')) {
        if (!['sisu','reset','left'].includes(raw.k17)) return initial;
        p.k17 = raw.k17;
      }
    }
    if (Array.isArray(raw.marks)) {
      const known=[...new Set(raw.marks.filter(id=>marks.has(id)))];
      if (known.length) p.marks=known;
    }
    // Una entrada remite al extremo de un pasaje, nunca a coordenadas libres.
    if (p.step!=='end' && validEntry(p,raw.entry)) p.entry=raw.entry;
    if (p.step==='end' && raw.visits) {
      for (const year of [0,1]) {
        const key=raw.visits[year];
        if (validEntry(revisit(p,year),key)) (p.visits ??= {})[year]=key;
      }
    }
    // Filtrar las coordenadas contra los límites de patrulla al restaurar.
    const fallen=wrecks(p.step,raw.fallen);
    if (fallen) p.fallen=fallen;
    const past=chapter(p.step) && wrecks('box',raw.past);
    if (past) p.past=past;
    return p;
  } catch { return initial; }
}

// Las líneas breves se oyen por radio sobre la escena en marcha. Solo dos
// decisiones y el cierre detienen el control del equipo.
export function encounter(p, lead) {
  const trace = p.anchor === 'civil' ? 'beacon' : 'route';
  const one = (step, from, text, extra={}) => ({ lines: [[from,text]], options: [[null,{ step, ...extra }]] });
  switch (p.step) {
    case 'bridge': return one('lock','K-17','Control… ¿cuál de las dos naves despega?');
    case 'lock': return one('yard','Tsugu','Las dos dicen PA-04. Esta lleva 147 años en vuelo.');
    case 'yard': return one('seal','Control','¡Cierren la esclusa! Hay algo detrás.');
    case 'seal': return one('witness','Limen','Está tirando del puerto. ¡Corta los anclajes!');
    case 'witness': return one('box','Control','El anclaje aguanta una carga más.');
    case 'box': return {
      title: 'Una sola carga',
      lines: [['Voz en la cápsula','¿Pueden volver por mí?']],
      options: [
        ['Salvar la cápsula', { step: 'clock', anchor: 'civil' }, 'La ruta de regreso se pierde.'],
        ['Guardar la navegación', { step: 'clock', anchor: 'archive' }, 'La cápsula queda a la deriva.'],
      ],
    };
    case 'clock': return one('robot','K-17','¿Han pasado 147 años? Sigo bajo la prensa.');
    case 'robot': return {
      title: 'La prensa', art: true,
      lines: [['K-17','Si me reinician… ¿recordaré dónde guardé mi taza?']],
      options: [
        ['Buscar la batería', { step: 'cell' }, 'Conserva su memoria.'],
        ['Reiniciar a K-17', { step: trace, k17: 'reset' }, 'Olvidará todo.'],
        ['Seguir sin él', { step: trace, k17: 'left' }, 'Queda bajo la prensa.'],
      ],
    };
    case 'cell': return one('return','K-17','¡Aquí abajo! La luz azul.');
    case 'return': return one(trace,'K-17','Llámenme Sisu. Quiero ver el mar.', { k17:'sisu' });
    case 'beacon': return one('prototype','Voz de la cápsula','Oí cuatro golpes. ¿Quién dio el quinto?');
    case 'route': return one('prototype','Limen','Cuatro firmas y una quinta sin matrícula.');
    case 'prototype': return one('radio','Red de rescate','Quinta firma aceptada.');
    case 'radio': return one('end',lead + ' · 2472','No entren en la ciudad.');
    case 'end': return {
      title: 'El primer silencio',
      lines: [[lead + ' · grabación de 2472','No entren en la ciudad.' + (p.k17 === 'sisu' ? ' Sisu sabe por qué.' : '')],
        [p.anchor === 'civil' ? 'Cápsula' : 'Navegación',p.anchor === 'civil' ? 'La niña está a salvo. Reconoce tu voz.' : 'El vuelo partió de un puerto con dos faros.'],
        { sisu:['Sisu','¿Cómo sabías mi nombre hace 147 años?'], reset:['K-17','¿Para qué sirve una taza?'], left:['Taller','La prensa sigue cerrada. K-17 espera.'] }[p.k17]],
    };
  }
}
