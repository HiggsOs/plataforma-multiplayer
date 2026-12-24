import { T } from '../game/tiles.js';
import { nudge } from '../game/physics.js';
import { center, feet, clamp } from './techniques.js';
import { districts, passages, finds, has } from './districts.js';
import { stages, chapter, available, later } from './route.js';

export const roomName = (id,zone) => districts[id]?.name ?? (zone ? 'Muelle del reloj' : 'Muelle de fase');
const hue='#91ffde';
const labels = {
  bell:'Tañer',seed:'Plantar',crane:'Mover la grúa',drain:'Purgar',whale:'Sonda',
  manifest:'Leer manifiesto',arcade:'Jugar',west:'Girar espejo',east:'Girar espejo',
  lens:'Encender el faro',twin:'Mirar al este',roots:'Soltar las raíces',tree:'Escuchar',
  power:'Dar corriente',ticket:'Perforar billete',padL:'Dejar eco',padR:'Dejar eco',
  print:'Rastrear a K-17',sonar:'Localizar cápsula',scope:'Trazar ruta',cup:'Sentarse',
  lightFuse:'Cortar bobinas del faro',towerFuse:'Cortar bobinas de la torre',
};
const latch = {
  crane:'La grúa está en las vigas.',drain:'La válvula está en el fondo.',
  manifest:'Falta el manifiesto del PA-04.',roots:'Hay raíces en la polea del oeste.',
  power:'Falta corriente en la vía alta.',print:'Falta la firma de K-17.',
  signal:'Falta la señal de la torre.',ticket:'Admite un billete de la estación.',
};
const singleUse = new Set(['crane','seed','drain','manifest','west','east','roots','power','ticket','print','lightFuse','towerFuse']);
const anchors = {civil:['buoyA','buoyB','sonar'],archive:['starA','starB','scope']};
export const path = save => anchors[save.anchor] || [];
const plates=['padL','padR'];
const near = (p,{x,y}) => !p.dead && p.onGround &&
  Math.abs(center(p)-x*T)<T*1.15 && Math.abs(feet(p)-y*T)<8;

export function portals(save,room) {
  const list=[];
  for (const link of passages) {
    const i=link.ends.findIndex(end=>end.room===room);
    if (i<0 || chapter(link.at)!==chapter(save.step)) continue;
    // Los accesos de servicio se descubren desde dentro. El montacargas
    // no invade el puente antes de que se encienda en la bodega.
    if (room==='dock' && (later(link.at,save.step) || link.seal && !has(save,link.seal))) continue;
    if (['cabin','resonance'].includes(link.id) && !available(save,link)) continue;
    const target=link.ends[1-i];
    list.push({...link.ends[i],id:link.id,target,key:link.id+(1-i),seal:link.seal,
      label:roomName(target.room,chapter(save.step)),open:available(save,link)});
  }
  return list;
}

export function buildSites(w) {
  w.exits=portals(w.progress,w.room || 'dock');
  const plan=districts[w.room];
  w.devices=plan?.devices.map(([id,x,y])=>({id,x,y,label:labels[id],breaker:plan.breaker?.device===id})) || [];
  w.local={turned:{west:0,east:0},activated:{}};
  w.platforms=[];
  const tram=districts[w.room]?.tram;
  if (tram) {
    const [mark,a,b,y]=tram;
    const left=(a-1.5)*T,right=(b-1.5)*T;
    const dir=w.room==='tower' && !has(w.progress,mark) ? 1 : w.spawn.x>(a+b)*T/2 ? -1 : 1;
    w.platforms.push({id:'tram',x:dir<0 ? right : left,y:y*T,w:3*T,h:12,
      left,right,dir,mark,wait:w.room==='market' ? 1.5 : 3.35});
  }
}

function mark(w,id) {
  if (has(w.progress,id)) return false;
  w.progress={...w.progress,marks:[...(w.progress.marks || []),id]};
  w.local.activated[id]=w.t;
  w.dirty=true;
  for (const exit of w.exits) if (exit.seal===id) exit.open=true;
  return true;
}

function say(w,text,from=roomName(w.room,w.zone),time=3.4) {
  w.message={from,text,until:w.t+time};
}

function wake(w,d,id,text,cue='activate') {
  const first=mark(w,id);
  w.local.activated[d.id]=w.t;
  w.effect('ring',d.x*T,d.y*T-21,hue,1,.5);
  if (first) {
    w.burst(d.x*T,d.y*T-29,hue,14);
    if (finds[id]) for (const p of w.players) {
      if (!p.dead) p.hp=Math.min(p.capacity,p.hp+1);
    }
  }
  w.sound(cue,d.x*T);
  if (text) say(w,text,finds[id] || undefined);
}

export function usable(w,d) {
  const {id}=d,save=w.progress;
  if (!d.label || singleUse.has(id) && has(save,id)) return false;
  if (plates.includes(id)) return !has(save,'paired') && w.local.echo?.id!==id;
  if (id==='tree') return has(save,'seed');
  if (id==='lens') return !has(save,'focus');
  if (id==='sonar' || id==='scope') return path(save)[2]===id && !has(save,'signal');
  return true;
}

export function nearbySite(w,p) {
  if (w.training || w.spar || w.duel?.engaged || w.transit || p.dead || !p.onGround) return;
  return w.devices.find(d=>near(p,d) && usable(w,d)) || w.exits.find(d=>near(p,d));
}

export function guardian(w,d) {
  const plan=districts[w.room];
  const lock=d.breaker ? plan.breaker : plan?.lock;
  if (lock && lock.device===d.id && !has(w.progress,d.id)) {
    const e=w.enemies[lock.post];
    if (e.hp) return e;
  }
}

export function mirrorStep(w,id) {
  if (has(w.progress,id)) return 2;
  return (w.local.turned[id]+(id==='east' ? 1 : 0))%4;
}

function turn(w,d) {
  w.local.turned[d.id]++;
  w.local.activated[d.id]=w.t;
  if (mirrorStep(w,d.id)===2) {
    const other=d.id==='west' ? 'east' : 'west';
    wake(w,d,d.id,has(w.progress,other) ? 'Los haces se cruzan arriba.' :
      'Un haz más, al '+(other==='east' ? 'este.' : 'oeste.'),'prism');
  } else w.sound('ratchet',d.x*T);
}

function useDevice(w,d,p) {
  const {id,x}=d, local=w.local, save=w.progress;
  switch (id) {
    case 'bell': {
      const note=local.note || 0;
      w.sound('chime',x*T,note);
      local.activated.bell=w.t;
      local.note=(note+1)%4;
      if (!local.note) wake(w,d,'chime','Hay alguien al otro lado del agua.','answerBell');
      break;
    }
    case 'seed': wake(w,d,id,'Alguien tendrá que regarla.','drone'); break;
    case 'crane': wake(w,d,id,'La grúa llega hasta la bodega.','motor'); break;
    case 'drain':
      for (const v of w.vents) v.off=true;
      wake(w,d,id,'Se abre la entrada oeste de la bodega.','sluice');
      break;
    case 'whale': wake(w,d,id,null,'whalesong'); break;
    case 'manifest': wake(w,d,id,'PA-04. El ascensor de abajo vuelve al puente.'); break;
    case 'lightFuse': case 'towerFuse':
      wake(w,d,id,id==='lightFuse' ? 'Bobinas del faro desconectadas.' : 'Vía segura en la torre.','breaker');
      break;
    case 'arcade':
      if (local.game && !local.game.over) {
        if (!local.game.h) local.game.v=83;
        w.sound('spring',x*T);
      } else {
        local.game={x:28,h:0,v:0,score:0};
        wake(w,d,id,null,'arcade');
      }
      break;
    case 'west': case 'east': turn(w,d); break;
    case 'lens':
      if (has(save,'west') && has(save,'east')) wake(w,d,'focus','La esclusa ya tiene luz.','beaconOn');
      else say(w,'Orienta los dos espejos hacia la lente.');
      break;
    case 'twin': wake(w,d,id,'El faro de enfrente parpadea primero.','answerBell'); break;
    case 'roots': wake(w,d,id,'La puerta del este está libre.','sluice'); break;
    case 'tree': wake(w,d,id,'Aún tiene tu placa en el tronco.','canopy'); break;
    case 'power': wake(w,d,id,'Vía en servicio hacia el oeste.','motor'); break;
    case 'ticket': wake(w,d,id,'Última parada antes del mar.','arcade'); break;
    case 'padL': case 'padR':
      local.echo={...d,index:p.index,dir:p.facing,motion:{...p.motion}};
      say(w,'Tu eco se queda. Pisa la otra placa.');
      w.sound('prism',x*T);
      break;
    case 'print':
      if (has(save,'paired')) wake(w,d,id,'K-17 localizado. Baja al ascensor del reloj.');
      else say(w,'Dos placas. Una sola firma.');
      break;
    case 'sonar': case 'scope':
      if (path(save).slice(0,2).every(k=>has(save,k))) {
        wake(w,d,'signal',id==='scope' ? 'La ruta apunta al lector del muelle.' : 'Hay pulso en la baliza del muelle.','beaconOn');
      } else say(w,id==='scope' ? 'Pisa las dos estrellas en lo alto.' : 'Pisa las dos boyas del canal.');
      break;
    case 'cup': {
      if (p.seated) { p.seated=0; break; }
      p.seated=.001;
      p.facing=-1;
      p.vx=0;
      const withSisu=save.k17==='sisu';
      const text=withSisu ? 'Te guardé el sitio de la ventana.' :
        save.k17==='left' ? 'La taza todavía está tibia.' : 'K-17  ·  Primer turno, 2472.';
      wake(w,d,id,text,withSisu ? 'sisu' : 'canopy');
      break;
    }
  }
}

export function useSite(w,p) {
  const d=nearbySite(w,p);
  if (!d) return false;
  if (guardian(w,d)) {
    say(w,d.breaker ? 'Desarma al centinela para cortar las bobinas.' : districts[w.room].lock.hint,'Blindaje',2.8);
    return false; // El botón aún puede parar el golpe del guardián.
  }
  if (d.target) {
    if (!d.open) {
      const reason=d.seal && !has(w.progress,d.seal) ? latch[d.seal] :
        w.zone ? 'Primero vuelve al taller de K-17.' : 'Primero abre el paso en el muelle.';
      say(w,reason,d.label);
      w.sound('block',d.x*T);
    } else {
      w.transit={key:d.key,t:0};
      w.sound('passage',d.x*T);
    }
  } else useDevice(w,d,p);
  return true;
}

function moveCar(w,car,dt) {
  if (!has(w.progress,car.mark)) return;
  if (car.wait>0) { car.wait-=dt; return; }
  const x=car.x;
  car.x=clamp(x+car.dir*dt*172,car.left,car.right);
  for (const p of w.players) {
    if (p.dead || !p.onGround || Math.abs(feet(p)-car.y)>=1 ||
        p.x+p.w<=x || p.x>=x+car.w) continue;
    // El coche pasa por debajo de quien lo espera en la estación.
    if (p.standOn!==car.id && Math.abs(x-(car.dir<0 ? car.left : car.right))<car.w) continue;
    nudge(p,w.level,car.x-x,0);
  }
  if (car.x===car.left || car.x===car.right) {
    car.dir*=-1;
    car.wait=1.6;
    w.sound('latch',car.x);
  }
}

function playCabinet(w,g,dt) {
  if (g.over) return;
  if (!w.players.some(p=>near(p,w.devices.find(d=>d.id==='arcade')))) {
    w.local.game=null;
    return;
  }
  g.h=Math.max(0,g.h+(g.v-=dt*285)*dt);
  g.x-=dt*(17+Math.min(12,g.score));
  if (Math.abs(g.x)<3 && g.h<4) {
    g.over=true;
    w.sound('shutdown',55*T);
  } else if (g.x< -8) {
    g.x=28;
    g.score++;
    if (g.score>(w.progress.record || 0)) {
      w.progress={...w.progress,record:g.score};
      w.dirty=true;
    }
    w.sound('chime',55*T,g.score%4);
  }
}

export function updateSites(w,dt) {
  for (const car of w.platforms) moveCar(w,car,dt);
  const {room,local,progress}=w;
  if (room==='hold' && local.game) playCabinet(w,local.game,dt);
  if (room==='lookout') for (const p of w.players) {
    if (!p.seated) continue;
    if (!p.onGround || p.dead || p.attack || p.dash || Math.abs(p.vx)>1) p.seated=0;
    else p.seated=Math.min(1,p.seated+2.8*dt);
  }
  if (room==='archive' && !has(progress,'paired')) {
    const pads=w.devices.filter(d=>plates.includes(d.id));
    const active=pads.filter(d=>local.echo?.id===d.id || w.players.some(p=>near(p,d)));
    if (active.length===2) {
      wake(w,active.find(d=>d.id!==local.echo?.id),'paired','Una quinta firma en el lector central.','five');
    }
  }
  if (room==='tower') {
    const [a,b]=path(progress);
    for (const d of w.devices) if ((d.id===a || d.id===b) && !has(progress,d.id) && w.players.some(p=>near(p,d))) {
      const paired=has(progress,d.id===a ? b : a);
      wake(w,d,d.id,paired ? (a==='starA' ? 'Enfoque listo en el telescopio.' : 'El sonar responde al oeste.') : null,'prism');
    }
  }
  // Un golpe puede mover el espejo igual que la manivela. Solo una muesca
  // por ataque, aunque varios fotogramas del golpe atraviesen el cristal.
  if (room==='light') for (const d of w.devices) {
    if (d.id!=='east' && d.id!=='west' || has(w.progress,d.id)) continue;
    for (const p of w.players) {
      const a=p.attack;
      if (!a || !a.released || a.turned || a.t>=a.end || Math.abs(feet(p)-d.y*T)>46) continue;
      const dx=(d.x*T-center(p))*a.dir;
      if (dx< -12 || dx>Math.min(85,a.reach || 48)) continue;
      turn(w,d);
      a.turned=true;
      break;
    }
  }
}

export function objective(save,room) {
  const complete=key=>has(save,key);
  const {step}=save;
  if (save.free) return 'Exploración libre. Cambia de época desde el mapa.';
  if (!room || room==='dock') {
    if (step==='lock' && !complete('manifest')) return 'Entra por el mercado o por las bombas y busca el manifiesto.';
    if (step==='seal' && !complete('focus')) return 'Enciende el faro desde la grúa o la galería.';
    if (step==='robot' && !complete('print')) return 'Llega al archivo por el jardín o por la estación.';
    if ((step==='beacon' || step==='route') && !complete('signal')) return 'Busca la señal en la torre, junto al taller.';
    return stages[step].task;
  }
  if (['market','pumps'].includes(room) && complete('manifest')) return 'Vuelve al muelle de fase por el acceso de servicio.';
  if (['garden','rail'].includes(room) && complete('print')) return 'Vuelve al muelle del reloj por el acceso de servicio.';
  if (room==='light' && complete('focus') && later('seal',step)) return 'Regresa por el techo de la bodega y baja al ascensor.';
  if (room==='tower' && complete('signal') && later('beacon',step)) return 'Vuelve por el archivo y baja al ascensor del reloj.';
  switch (room) {
    case 'market': return complete('crane') ? 'Bodega por la galería este.' : 'Pon en marcha la grúa en lo alto del mercado.';
    case 'pumps': return complete('drain') ? 'Bodega por la compuerta oeste.' : 'Purga las tuberías en el fondo del canal.';
    case 'hold': return complete('focus') && complete('manifest') ? 'Baja al ascensor del muelle.' :
      complete('manifest') ? 'Ascensor al muelle abajo, faro en el techo.' : 'Sube al puente de mando de la Peregrina.';
    case 'light': return complete('focus') ? 'Regresa al muelle de fase.' : complete('west') && complete('east') ?
      'Enciende la lente en lo alto del faro.' : 'Gira los dos espejos hasta iluminar la lente.';
    case 'garden': return complete('roots') ? 'Archivo por la copa del jardín, al este.' : 'Libera la polea que cubren las raíces al oeste.';
    case 'rail': return complete('power') ? 'Archivo por el andén oeste.' : 'Activa el tren sobre la vía este.';
    case 'archive': return complete('signal') && complete('print') ? 'Baja al ascensor del reloj.' :
      complete('print') ? 'Ascensor del reloj en el centro, torre al este.' :
      complete('paired') ? 'Sube al lector central.' : 'Deja tu eco en una placa y pisa la otra.';
    case 'tower': return complete('signal') ? 'Vuelve al muelle.' : save.anchor==='civil' ?
      'Pisa las dos boyas y sigue el pulso al oeste.' : 'Pisa las dos estrellas y sube al telescopio.';
    case 'lookout': return 'Aquí terminaba el turno de K-17.';
  }
}

// Luces de servicio. Se señalan los ramales válidos, nunca los secretos.
// El mapa y el escenario usan los mismos hitos.
export function waypoints(w) {
  const {progress:s,room}=w;
  const on=key=>has(s,key);
  if (s.free) return [];
  switch (room) {
    case 'market': return [on('manifest') ? 'bazaar' : on('crane') ? 'hoist' : 'crane'];
    case 'pumps': return [on('manifest') ? 'inlet' : on('drain') ? 'bilge' : 'drain'];
    case 'hold': return !on('manifest') ? ['manifest'] : on('focus') ? ['freight'] : ['freight','roof'];
    case 'light': {
      if (on('focus')) return [later('seal',s.step) ? 'roof' : 'gallery'];
      const mirrors=['west','east'].filter(k=>!on(k));
      return mirrors.length ? mirrors : ['lens'];
    }
    case 'garden': return [on('print') ? 'grove' : on('roots') ? 'canopy' : 'roots'];
    case 'rail': return [on('print') ? 'metro' : on('power') ? 'express' : 'power'];
    case 'archive': return on('print') ? (on('signal') ? ['press'] : ['press','aerial']) : on('paired') ? ['print'] :
      plates.filter(k=>k!==w.local.echo?.id);
    case 'tower': {
      if (on('signal')) return [later('beacon',s.step) ? 'aerial' : 'returnLine'];
      const [a,b,receiver]=path(s);
      const links=[a,b].filter(id=>!on(id));
      return links.length ? links : [receiver];
    }
    case 'lookout': return [];
    default:
      if (s.step==='lock' && !on('manifest')) return ['bazaar','inlet'];
      if (s.step==='seal' && !on('focus')) return ['pier','gallery'];
      if (s.step==='robot' && !on('print')) return ['grove','metro'];
      if (['beacon','route'].includes(s.step) && !on('signal')) return ['antenna'];
      return [];
  }
}
