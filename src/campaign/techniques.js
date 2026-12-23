// Los tiempos de todos los movimientos usan fotogramas de 60 Hz.
// Preparación, contacto, recuperación, daño y alcance en píxeles.
// La selección, los entrenamientos y las partidas leen el mismo repertorio.
export const kits = [
  {
    name:'Ariete', cue:'bunker', cd:1.8, color:'#ffb758',
    blows:['Directo','Revés','Martillo'],
    chain:[[5,3,10,12,52],[6,4,10,15,57],[10,5,17,24,70]],
    special:[9,6,18,22,44],
    aerial:'Ancla', dive:[5,19,13,22,20], plunge:675, rebound:550,
    keys:['hit','hit','special'],
    tip:'El ariete cargado rompe la guardia del custodio.',
  },
  {
    name:'Impulso aéreo', cue:'jet', cd:2.2, color:'#80eeff',
    blows:['Pulso','Doble pulso','Perforación'],
    chain:[[4,2,8,8,178],[4,5,7,10,178],[7,3,13,16,208]],
    special:[4,12,10,14,208],
    aerial:'Rebote', dive:[3,21,8,13,16], plunge:560, rebound:466,
    keys:['hit','hit','special','hit'],
    tip:'Dispara en el aire para rematar con un pulso perforante.',
  },
  {
    name:'Torreta auxiliar', cue:'deploy', cd:6, color:'#c4fc82',
    blows:['Llave','Gancho','Diagnóstico'],
    chain:[[5,3,9,10,61],[5,3,10,12,64],[8,5,15,18,73]],
    special:[10,3,10,0,0],
    aerial:'Remache', dive:[5,18,11,15,20], plunge:582, rebound:601,
    keys:['hit','hit','hit','special'],
    tip:'El tercer golpe marca al rival. El siguiente impacto hace daño extra.',
  },
  {
    name:'Campo vectorial', cue:'well', cd:3.5, color:'#e9b3ff',
    blows:['Onda','Órbita','Compresión'],
    chain:[[5,4,9,9,72],[6,4,11,13,70],[9,5,14,19,91]],
    special:[8,4,10,8,58],
    aerial:'Vórtice', dive:[6,22,11,16,23], plunge:492, rebound:553,
    keys:['special','hit','hit','hit'],
    tip:'Atrae rivales y detona el campo con el tercer golpe.',
  },
];

export const attackColors=kits.map(k=>k.color);
export const center=p=>p.x+p.w/2;
export const feet=p=>p.y+p.h;
export const clamp=(v,min,max)=>Math.max(min,Math.min(v,max));

function action(times,dir) {
  const [wind,active,recovery,power,reach]=times;
  return {dir,t:0,start:wind/60,end:(wind+active)/60,duration:(wind+active+recovery)/60,
    hit:new Set(),power,reach};
}

export function strike(index,combo,dive,dir) {
  return {...action(dive ? kits[index].dive : kits[index].chain[combo],dir),combo,dive};
}

export function technique(index,dir,linked=false) {
  return {...action(kits[index].special,dir),special:true,linked};
}

// Un impulso al despegar también consume el segundo salto. La esquiva
// horizontal se reserva para salir del peligro en los cuatro estilos.
export function canCast(p) {
  return !p.dead && !p.specialCd && !(p.index===1 && !p.onGround && !p.ab.doubleJump?.left);
}

export function recipe(index,keys) {
  return kits[index].keys.map(action=>keys[action]).join(' › ');
}
