import { btn, h } from '../core/dom.js';
import { crew, createMission } from './story.js';
import { arenas } from './boss-patterns.js';
import { drawWitness } from './witness.js';
import { drawPrototype } from './prototype.js';
import { training } from './training.js';
import { kits, recipe } from './techniques.js';
import { controls } from './keys.js';
import { machine } from './threats.js';
import { sentinels, secondPulse } from './stances.js';
import { drawEnemy } from './machines.js';
import { glow } from './paint.js';

// Un duelo empieza con los recursos básicos. El progreso de campaña no entra
// en la construcción de la sala, ni siquiera si el guardado está en ese jefe.
export function practice(step,players,expert=false) {
  if (step==='training') return training(players);
  if (Object.hasOwn(sentinels,step)) {
    const w=createMission({step:'clock'},players);
    const enemy=machine([step,'clock',7.8,10,1.4,9.55],0,players.length-1,w.progress);
    w.enemies=[enemy];
    const {name,hint}=sentinels[step];
    w.spar={enemy,hits:0,name,hint:hint(controls(players[0].device))};
    w.vents=[];
    w.syncDoors(0,true);
    w.camera.training=enemy;
    w.camera.follow(w.players,w.level,0,true);
    return w;
  }
  const entry=step==='witness' ? {step} : {step:'prototype',anchor:'civil',k17:'left'};
  const world=createMission(entry,players);
  world.duel.expert=expert;
  return world;
}

const entries=[
  ['witness','Bahía exterior','Rompe los anclajes cuando brillen.','El barrido rebota en los extremos.'],
  ['prototype','Turbinas','Una parada a tiempo expone el núcleo.','Busca el hueco entre las llamas.'],
];

function opponent([step,site,hint,warning],onFight,expert) {
  const room=practice(step,[{device:'kbL',char:0}]);
  const b=room.duel, ghost=b.kind==='witness';
  // Usar las mismas articulaciones que en la partida. El lienzo solo muestra
  // al rival en suspensión, sin ejecutar el combate ni avanzar el guardado.
  b.engaged=true;
  b.phase=ghost ? (expert ? 2 : 1) : 3;
  b.state='ready';
  room.enemies=room.enemies.filter(e=>e.kind!=='pin');
  const canvas=h('canvas',{width:800,height:440,'aria-hidden':true});
  const c=canvas.getContext('2d');
  const option=btn([
    h('div',{className:'opponent'},canvas,h('small',{},site)),
    h('div',{className:'duel-name'},h('strong',{},arenas[b.kind].name),h('b',{'aria-hidden':true},'→')),
    h('span',{},expert ? warning : hint),
  ],()=>onFight(step),{className:'duel-card '+step});
  function draw(t) {
    room.fxTime=t;
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save();
    c.lineJoin=c.lineCap='round';
    c.translate(400,ghost ? 199 : 415);
    const scale=ghost ? 1.81 : 2.41;
    c.scale(scale,scale);
    c.translate(-b.x,-b.y);
    if (ghost) drawWitness(c,room);
    else drawPrototype(c,b,t);
    c.restore();
  }
  return {draw,option};
}

function sentinelCard(kind,i,onFight,keys) {
  const kit=sentinels[kind], gun=kind==='gun';
  const e=machine([kind,'clock',0,0,-4,4],i,0,{step:'clock'});
  e.targetX=-120;
  e.targetY=-21;
  const canvas=h('canvas',{width:640,height:460,'aria-hidden':true});
  const c=canvas.getContext('2d');
  const option=btn([
    h('div',{className:'opponent'},canvas,h('small',{},['Pinza','Ráfaga','Escudo'][i])),
    h('div',{className:'duel-name'},h('strong',{},kit.name),h('b',{'aria-hidden':true},'→')),
    h('span',{},kit.hint(keys)),
  ],()=>onFight(kind),{className:'duel-card '+kind});
  // Cada retrato reproduce una réplica sin disparar ni consultar la partida.
  const cycle=[['idle',1.8],['guard',.56],['dodge',kit.slide],['aim',kit.counter.wind],
    ['live',gun ? .67 : kit.counter.time],['recover',kit.counter.rest]];
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw(t) {
    if (quiet) t=0;
    let u=(t+i*1.63)%6.1;
    e.state='idle';
    for (const [state,duration] of cycle) {
      if (u<duration) { Object.assign(e,{state,elapsed:u,duration}); break; }
      u-=duration;
    }
    const live=e.state==='live', dodge=e.state==='dodge';
    e.retort=e.state==='aim' || live;
    e.burst=gun && live ? (u<secondPulse ? 1 : 2) : 0;
    e.kick=e.burst ? Math.max(0,.15-u+(e.burst-1)*secondPulse) : 0;
    e.lift=dodge ? [14,3,6][i]*Math.sin(Math.PI*u/kit.slide) : 0;
    c.clearRect(0,0,canvas.width,canvas.height);
    c.save();
    c.lineJoin=c.lineCap='round';
    c.translate([365,329,384][i],417);
    const scale=[5.55,6.5,5.28][i];
    c.scale(scale,scale);
    glow(c,0,-27,53,'#ffaf6c',.24);
    drawEnemy(c,e,t);
    c.restore();
  }
  return {option,draw};
}

export function duelMenu(app,players,{onFight,onBack,choose,expert,setExpert,patrols,switchRivals}) {
  const touch=app.input.isTouch;
  const first=players[0] ?? {char:0,device:touch ? 'touch' : 'kbL'};
  const keys=controls(first.device);
  const rivals=patrols ? Object.keys(sentinels).map((kind,i)=>sentinelCard(kind,i,onFight,keys)) :
    entries.map(entry=>opponent(entry,onFight,expert));
  const operators=crew.map(({name,color,portrait},i)=>{
    const slots=players.flatMap((p,j)=>p.char===i ? ['P'+(j+1)] : []);
    return btn([
      h('i',{style:'background-position:'+portrait}),
      h('strong',{},name),
      slots.length>0 && h('b',{},slots.join(' ')),
    ],()=>choose(i),{'aria-pressed':slots.length>0 || (!players.length && !i),style:'--accent:'+color});
  });
  app.ui(h('main',{className:'sf briefing duel-menu'},
    h('section',{className:'dossier'},
      h('div',{className:'duel-heading'},
        h('div',{},h('small',{},'Puerto Áureo  /  1–4 locales'),h('h2',{},patrols ? 'Centinelas' : 'Duelos')),
        btn(patrols ? 'Jefes' : 'Centinelas',switchRivals,{className:'rival-switch'}),
        !patrols && h('div',{className:'difficulty',role:'group','aria-label':'Dificultad'},
          btn('Normal',()=>setExpert(false),{'aria-pressed':!expert}),
          btn('Desafío',()=>setExpert(true),{'aria-pressed':expert})),
        btn('← Volver',onBack)),
      h('div',{className:'challengers'+(patrols ? ' patrols' : '')},rivals.map(r=>r.option)),
      h('div',{className:'operators',role:'group','aria-label':'Elegir operativo'},operators),
      h('div',{className:'drill'},
        h('span',{},h('b',{},kits[first.char].name),'   ·   '+recipe(first.char,keys)),
        btn((touch ? '' : keys.special+'   ·   ')+'Práctica',()=>onFight('training'),{className:'training-link'})),
      h('p',{className:'controls'},touch ? 'Elige un operativo y toca a tu rival.' :
        'Espacio o ↑ para unirse   ·   A/D operativo   ·   S rival   ·   '+
          (patrols ? 'C jefes' : 'E dificultad   ·   C centinelas')+'   ·   Enter para luchar'),
    )));
  return t=>rivals.forEach(r=>r.draw(t));
}
