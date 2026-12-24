// Cartografía de Puerto Áureo. Cada andén se da en baldosas [inicio, piso,
// longitud]. El último piso es firme. Las pasarelas dejan bajar con ↓ + salto.
// Las dos épocas comparten los cimientos, incluso la jardinera del mercado.
const plaza = [
  [0,15,24],[27,15,20],[50,15,12],
  [7,12,7],[17,12,5],[33,12,6],[48,12,14],
  [2,9,7],[12,9,7],[21,9,6],[39,9,5],[51,9,5],
  [0,6,5],[26,6,9],[43,6,6],
];
const receiver = [
  [0,15,17],[20,15,22],[45,15,21],
  [7,12,6],[23,12,6],[36,12,6],[52,12,6],
  [0,9,9],[12,9,6],[27,9,11],[46,9,6],[57,9,8],
  [6,6,7],[18,6,7],[33,6,6],[41,6,6],[52,6,6],
  [12,3,5],[24,3,9],[48,3,5],
];

// Puestos [tipo, posición, piso, límite izquierdo, derecho]. Su índice se
// guarda en la partida. Las bobinas se alimentan de los motores de la sala.
// Los dos accesos de cada época permiten cortar la energía de su guardián.
export const districts = {
  market: {
    name:'Mercado de faroles', zone:0, width:62, floors:plaza,
    posts:[['watch',18,15,14,22],['gun',41,15,36,45]],
    coils:[{x:16.5,y:9,off:'crane'}],
    vents:[[31,15,3.2]],
    devices:[['bell',2.5,6],['crane',30,6],['seed',46,6]],
    tram:['crane',33,47,6],
  },
  pumps: {
    name:'Casa de bombas', zone:0, width:60,
    floors:[
      [0,15,12],[15,15,30],[48,15,12],
      [0,12,6],[11,12,6],[28,12,6],[40,12,6],[51,12,5],
      [4,9,7],[17,9,6],[30,9,9],[46,9,5],[54,9,6],
      [9,6,7],[22,6,7],[37,6,8],[50,6,4],
    ],
    posts:[['shield',36,15,30,41]],
    coils:[{x:39.5,y:6,off:'drain'}],
    vents:[[43,15,3.3],[31,15,3.1],[19,15,2.7],[13,12,3.2]],
    devices:[['drain',24,15],['whale',11,6]],
  },
  hold: {
    name:'Bodega de la Peregrina', zone:0, width:68,
    floors:[
      [0,15,17],[20,15,28],[51,15,17],
      [7,12,8],[18,12,6],[29,12,10],[44,12,7],[56,12,6],
      [5,9,7],[13,9,5],[23,9,7],[39,9,6],[52,9,5],[61,9,6],
      [0,6,7],[17,6,5],[28,6,5],[35,6,6],[47,6,5],[57,6,5],
      [21,3,5],[31,3,7],[52,3,6],
    ],
    posts:[['shield',24,15,21,29],['watch',55,15,52,59],['watch',34.5,3,31.7,37.3]],
    lock:{device:'manifest',post:2,keys:['crane','drain'],hint:'La grúa y la válvula cortan la corriente.'},
    vents:[[33,12,3.2],[45,15,3]],
    breaker:{device:'lightFuse',post:0},
    devices:[['manifest',34,3],['arcade',55,3],['lightFuse',24.5,15]],
  },
  light: {
    name:'Faro de los gemelos', zone:0, width:60,
    floors:[
      [0,15,21],[24,15,12],[39,15,21],
      [5,12,6],[16,12,7],[27,12,6],[37,12,7],[49,12,6],
      [10,9,7],[22,9,5],[33,9,5],[43,9,7],[54,9,6],
      [5,6,6],[16,6,6],[25,6,5],[31,6,5],[38,6,6],[49,6,6],
      [0,3,6],[27,3,6],[55,3,5],
    ],
    posts:[['gun',30,15,26,34],['watch',49,15,44,53],['watch',20.8,12,16.7,22.3]],
    circuit:'lightFuse', coils:[{x:14.2,y:9,wave:true,off:'west'},{x:35.5,y:6,off:'focus'}],
    vents:[[9,15,3.1],[42,15,2.7]],
    devices:[['west',20,12],['east',40,12],['lens',30,3],['twin',57,3]],
  },
  garden: {
    name:'Jardín del óxido', zone:1, width:62,
    floors:[...plaza,[6,3,7],[34,9,5],[55,6,6]],
    posts:[['gun',22,15,16,23],['shield',39,15,34,45]],
    coils:[{x:24.5,y:9,off:'seed'},{x:32,y:6,wave:true,off:'print'}],
    vents:[[12,15,3.45],[32,15,2.7]],
    devices:[['roots',10,3],['tree',46,6]],
    canopy:[[35,6,8],[49,6,6]],
  },
  rail: {
    name:'Estación sumergida', zone:1, width:64,
    floors:[
      [0,15,14],[17,15,12],[32,15,20],[55,15,9],
      [3,12,7],[13,12,8],[27,12,7],[41,12,7],[52,12,6],
      [0,9,7],[18,9,7],[34,9,6],[47,9,5],[58,9,6],
      [6,6,10],[39,6,6],[52,6,7],
      [1,3,6],[43,3,6],
    ],
    posts:[['watch',23,15,19,27],['shield',41,15,35,46]],
    coils:[{x:10.5,y:6,wave:true,on:'power',off:'print'}],
    vents:[[33,15,3],[49,15,3.3]],
    devices:[['power',55,6],['ticket',45,3]],
    tram:['power',13,41,6],
  },
  archive: {
    name:'Archivo de firmas', zone:1, width:66, floors:receiver,
    posts:[['gun',32,15,27,37],['shield',28.5,3,24.8,32.2]],
    lock:{device:'print',post:1,keys:['roots','power'],hint:'Libera las raíces y conecta la vía para apagarlo.'},
    vents:[[9,12,3.25],[55,12,3.25]],
    breaker:{device:'towerFuse',post:0},
    devices:[['padL',21,6],['padR',44,6],['print',29,3],['towerFuse',32.5,15]],
  },
  tower: {
    name:'Torre de señales', zone:1, width:66,
    floors:[
      [0,15,13],[16,15,14],[33,15,17],[53,15,13],
      [4,12,6],[12,12,6],[22,12,6],[31,12,5],[40,12,6],[52,12,7],
      [0,9,6],[8,9,6],[18,9,6],[27,9,6],[45,9,6],[57,9,7],
      [4,6,6],[14,6,6],[23,6,5],[32,6,6],[40,6,6],[50,6,6],[60,6,6],
      [9,3,7],[19,3,7],[36,3,6],[55,3,6],
    ],
    posts:[['watch',20,15,18,26],['shield',41,15,36,46],['gun',48,9,46,50],['watch',40,3,36.7,41.3]],
    circuit:'towerFuse', coils:[{x:16,y:6,wave:true,on:'signal'},{x:35,y:6,on:'signal'}],
    vents:[[15,12,3],[34,15,3.15],[54,12,2.9]],
    devices:[['sonar',5,15],['scope',12,3],['buoyA',24,12],['buoyB',48,15],
      ['starA',22,3],['starB',39,3]],
    tram:['signal',7,52,6],
  },
  lookout: {
    name:'El último turno', zone:1, width:26,
    floors:[[0,15,26],[0,12,10],[13,12,5],[18,9,8]],
    devices:[['cup',22,9]],
  },
};

// Las dársenas son cruces, no niveles siguientes. El requisito de un enlace
// se comprueba en ambos sentidos, también al cargar una partida antigua.
const passage = (id,at,a,b,seal) => ({id,at,seal,ends:[a,b].map(([room,x,y])=>({room,x,y}))});
export const passages = [
  passage('bazaar','lock',['dock',19.5,10],['market',3,15]),
  passage('inlet','lock',['dock',31.5,10],['pumps',57,9]),
  passage('sluice','lock',['market',30,15],['pumps',34,9]),
  passage('hoist','lock',['market',58,12],['hold',3,6],'crane'),
  passage('bilge','lock',['pumps',3,12],['hold',65,15],'drain'),
  passage('freight','lock',['hold',36,15],['dock',25.5,10],'manifest'),
  passage('roof','lock',['hold',23,3],['light',3,3],'manifest'),
  passage('pier','seal',['dock',66.5,8],['light',3,15]),
  passage('gallery','seal',['dock',83,6],['light',57,9]),
  passage('grove','robot',['dock',4.5,10],['garden',3,15]),
  passage('metro','robot',['dock',16.5,8],['rail',61,9]),
  passage('tunnel','robot',['garden',30,15],['rail',31,12]),
  passage('canopy','robot',['garden',58,6],['archive',3,9],'roots'),
  passage('express','robot',['rail',3,9],['archive',62,9],'power'),
  passage('press','robot',['archive',33,9],['dock',10,10],'print'),
  passage('aerial','robot',['archive',50,3],['tower',3,9],'print'),
  passage('antenna','beacon',['dock',43,10],['tower',62,15]),
  passage('returnLine','beacon',['tower',61,6],['dock',56,7],'signal'),
  passage('break','beacon',['rail',4,3],['lookout',3,12]),
  passage('cabin','beacon',['tower',58,3],['lookout',7,12],'ticket'),
  passage('resonance','beacon',['garden',2.5,6],['lookout',11,15],'chime'),
];

export const has = (save,mark) => !!save.marks?.includes(mark);
export const required = {lock:'manifest',seal:'focus',robot:'print',beacon:'signal',route:'signal'};
export const ready = (save,step=save.step) => !required[step] || has(save,required[step]);

export const finds = {
  chime:'El quinto tañido',seed:'Una semilla',whale:'Canto de hierro',arcade:'PMaker',
  twin:'El otro faro',tree:'147 anillos',ticket:'Billete sin fecha',cup:'La taza de K-17',
};
export const marks = new Set([...Object.keys(districts),...Object.keys(finds),
  'crane','drain','manifest','west','east','focus','roots','power','paired','print',
  'buoyA','buoyB','starA','starB','signal','lightFuse','towerFuse']);

export function endOf(key) {
  if (typeof key!=='string') return;
  const link=passages.find(l=>key===l.id+'0' || key===l.id+'1');
  if (link) return link.ends[Number(key.at(-1))];
}
