import { center, feet, clamp } from './techniques.js';
import { T } from '../game/tiles.js';
import { clear } from './devices.js';
import { hitPlayer } from './impact.js';
import { aimLunge, advanceLunge, lungeZone } from './boss-patterns.js';
import { sentinels, phaseTime, move, span, barrel, change, secondPulse, open, reach, lockTime, range, flankZone } from './stances.js';

export function walk(e,delta) {
  const last=e.x;
  e.x=clamp(e.x+delta,e.left,e.right);
  e.stride+=Math.abs(e.x-last)*.13;
  if (Math.abs(e.x-last)>.03) e.walk=1;
}

// El compañero que cubre el otro extremo del andén espera su turno o
// elige a otro operativo. El blanco queda fijado hasta terminar la serie.
function acquire(w,e,kit,dt) {
  e.ram=e.flank=false;
  let near=null, free=null, best=Infinity, min=Infinity;
  const sight=e.alertUntil>w.t ? Math.max(kit.sight,238) : kit.sight;
  for (const p of w.players) {
    if (p.dead) continue;
    const dx=center(p)-e.x, distance=Math.abs(dx), height=feet(p)-e.y;
    if (distance>sight || Math.abs(height)>(e.kind==='gun' ? 142 : 68) ||
      !clear(w,e.x,e.y-e.h*.57,center(p),p.y+p.h*.56)) continue;
    if (distance<min) { min=distance; near=p; }
    if (distance>kit.reach || distance>=best || p.respite>0) continue;
    if (w.enemies.some(a=>a!==e && a.hp && a.focus===p && !open(a))) continue;
    best=distance;
    free=p;
  }
  const p=free || near;
  if (!p) {
    if (e.state!=='idle') change(e,'idle',1);
    if (e.kind!=='gun') {
      if (e.x<=Math.max(e.left,e.home-40)) e.dir=1;
      if (e.x>=Math.min(e.right,e.home+40)) e.dir=-1;
      walk(e,e.dir*dt*19);
    }
    return;
  }
  const dx=center(p)-e.x;
  if (dx && (free || Math.abs(dx)>4)) e.dir=Math.sign(dx);
  if (!free) {
    if (e.state!=='cover') change(e,'cover',1);
    if (min>kit.reach) walk(e,e.dir*dt*kit.speed);
    return;
  }
  Object.assign(e,{focus:p,retort:false,respond:false,stepped:false,connected:false,burst:0});
  if (e.opener==='lunge' && !e.series) {
    e.ram=true;
    aimLunge(e,center(p));
    change(e,'aim',move(e).wind);
    w.sound('charge',e.x);
    return;
  }
  target(e);
  change(e,'guard',kit.guard);
  w.sound('brace',e.x);
}

function target(e) {
  const p=e.focus;
  if (p.dead || (center(p)-e.x)*e.dir<0) return;
  e.targetX=center(p);
  e.targetY=p.y+p.h*.56;
}

function withdraw(w,e,kit) {
  // No retroceder a través de una puerta, hacia un abismo ni más allá
  // del alcance de la réplica. Sin espacio se planta y bloquea.
  const dx=(center(e.focus)-e.x)*e.dir;
  const room=e.kind==='gun' ? kit.reach-dx : kit.counter.travel+kit.counter.reach-12-dx;
  const shift=span(e,-Math.min(kit.retreat,Math.max(0,room)));
  if (e.stepped || dx<=0 || Math.abs(shift)<16) return false;
  e.stepped=true;
  e.from=e.x;
  e.travel=shift;
  e.push=0;
  change(e,'dodge',kit.slide);
  w.effect('skid',e.x,e.y,'#ffce82',e.dir,kit.slide);
  w.sound(e.kind==='gun' ? 'jetstep' : e.kind==='shield' ? 'ratchet' : 'springstep',e.x);
  return true;
}

function prepare(w,e) {
  e.retort=e.respond;
  e.respond=false;
  target(e);
  change(e,'aim',move(e).wind);
  w.sound(e.retort ? 'answer' : e.kind==='gun' ? 'sight' : e.kind==='shield' ? 'charge' : 'alarm',e.x);
}

// El centinela solo recuerda las estelas que vio en su andén. Una esquiva
// tardía puede cruzar la trayectoria ya fijada, incluso si se repite.
function readTrail(w,e) {
  if (e.flank || !e.focus) return false;
  const ready=e.state==='guard' || e.state==='dodge' ||
    e.state==='aim' && e.duration-e.elapsed>.14 && (e.kind!=='gun' || phaseTime(e)<lockTime);
  for (const p of w.players) {
    const dx=center(p)-e.x;
    if (p.dead || Math.abs(feet(p)-e.y)>46 || Math.abs(dx)>204) continue;
    let trace=e.traces?.[p.slot];
    if (p.dash>0 && (!trace || w.t-trace.at>.23)) {
      // Dos compañeros que se turnan muy deprisa dejan dos estelas.
      // El primer flanqueo del aliado libre sigue siendo una oportunidad.
      const repeated=trace && w.t-trace.at<2.15 || e.lastTrail!=null && w.t-e.lastTrail<.78;
      e.traces ??= [];
      e.traces[p.slot]=trace={at:w.t,repeated};
      e.lastTrail=w.t;
    }
    if (!ready || !trace || w.t-trace.at>.37) continue;
    const crossed=p===e.focus && dx*e.dir<0;
    if (!crossed && (!trace.repeated || Math.abs(dx)>sentinels[e.kind].flank.reach+16)) continue;
    e.flank=e.retort=true;
    e.ram=e.respond=false;
    e.lift=e.push=0;
    e.dir=Math.sign(dx) || e.dir;
    e.wallLeft=0;
    e.wallRight=(w.gates.find(g=>!g.open && g.x*T>e.x)?.x ?? w.level.w)*T;
    change(e,'aim',move(e).wind);
    w.sound('pivot',e.x);
    return true;
  }
  return false;
}

function flank(w,e) {
  for (const p of w.players) {
    const {inner,outer,height}=flankZone(e,center(p)-e.x);
    const dx=Math.abs(center(p)-e.x);
    if (dx+p.w*.35<inner || dx-p.w*.35>outer || feet(p)<e.y-height || p.y>e.y-2) continue;
    if (hitPlayer(w,p,e.x,e)) {
      if (e.state!=='live') return;
      e.connected=true;
    }
  }
}

function fire(w,e) {
  const {x,y,ux,uy}=barrel(e);
  const speed=move(e).speed;
  // A quemarropa, el cañón puede atravesar la silueta del jugador. El
  // primer tramo se comprueba desde la recámara y el fogonazo sale de la boca.
  let start=24;
  for (const p of w.players) {
    const dx=(center(p)-e.x)*e.dir;
    if (!p.dead && dx>=0 && dx<36) start=Math.min(start,Math.max(0,dx-12));
  }
  w.shots.push({x:e.x+ux*start,y:e.y-28+uy*start,vx:ux*speed,vy:uy*speed,
    color:e.retort ? '#ff6653' : '#ff9156',source:e,life:range/speed,volley:e.series});
  e.burst++;
  e.kick=.15;
  w.sound('gun',x);
  w.effect('hit',x,y,'#ffd995',e.dir,.15);
}

function launch(w,e,spec) {
  e.series++;
  if (e.kind==='gun') {
    const flight=Math.hypot(e.targetX-e.x,e.targetY-e.y+28)/spec.speed;
    change(e,'live',Math.max(.18,flight+.07)+(e.retort ? secondPulse : 0));
    fire(w,e);
  } else {
    e.from=e.x;
    e.travel=span(e,spec.travel);
    change(e,'live',spec.time);
    w.sound(e.kind==='shield' ? 'ram' : 'swipe',e.x);
    if (e.retort) w.effect('skid',e.x,e.y,'#ffe9b5',-e.dir,.23);
  }
}

function swing(w,e,f,spec) {
  const leap=e.kind==='watch' && e.retort;
  const u=leap ? 1-(1-f)**2 : f;
  if (e.ram) advanceLunge(e,f);
  else if (!e.connected) walk(e,e.from+e.travel*u-e.x);
  e.lift=leap ? Math.sin(f*Math.PI)*9 : 0;
  const lane=e.ram && lungeZone(e);
  for (const p of w.players) {
    const dx=(center(p)-e.x)*e.dir;
    if (lane) {
      const x=center(p), r=p.w*.38;
      if (x+r<=lane.x0 || x-r>=lane.x1 || feet(p)-1<=lane.y0 || p.y+4>=lane.y1) continue;
    } else if (dx< -10 || dx>reach(e) || feet(p)<e.y-spec.height-e.lift || p.y>e.y-4-e.lift) continue;
    if (hitPlayer(w,p,e.x,e)) {
      if (e.state!=='live') return;
      e.connected=true;
    }
  }
}

function settle(w,e,spec) {
  e.lift=0;
  e.focus.respite=.31;
  e.focus=null;
  if (e.kind==='shield') {
    w.sound('brake',e.x);
    w.effect('land',e.x,e.y,'#ffb585',e.dir,.36);
  }
  // Un golpe que da en el blanco conserva el blindaje mientras se rearma.
  // Al fallar, los apoyos patinan y el núcleo queda al descubierto.
  if (e.connected) change(e,'recoil',.49);
  else {
    change(e,'recover',spec.rest);
    w.sound('vent',e.x);
  }
}

export function patrol(w,e,dt) {
  const kit=sentinels[e.kind], f=phaseTime(e);
  e.kick=Math.max(0,e.kick-dt);
  if (e.state==='idle' || e.state==='cover') return acquire(w,e,kit,dt);
  if (readTrail(w,e)) return;
  const spec=move(e);
  if (e.ram && e.state==='aim') {
    advanceLunge(e,f);
    if (f>=1) {
      e.series++;
      change(e,'live',spec.time);
      w.sound('lunge',e.x);
      w.effect('skid',e.x,e.y,'#ffe9b5',-e.dir,.38);
    }
  } else if (e.flank && e.state==='aim') {
    if (f>=1) {
      e.series++;
      change(e,'live',spec.time);
      w.sound(e.kind==='watch' ? 'swipe' : e.kind==='gun' ? 'discharge' : 'ram',e.x);
      w.effect('land',e.x,e.y,'#ffe2ab',1,.34);
    }
  } else if (e.state==='guard' || e.state==='aim') {
    const guard=e.state==='guard';
    const dx=(center(e.focus)-e.x)*e.dir;
    const close=dx<(e.kind==='gun' ? 112 : 88) && dx>0;
    const bracing=guard ? f>.34 : e.kind==='gun' && f<lockTime;
    if (e.respond || bracing && close && e.kind!=='watch') {
      if (withdraw(w,e,kit)) return;
      if (e.respond) return prepare(w,e);
    }
    if (e.kind==='gun' && (guard || f<lockTime)) target(e);
    if (f>=1) {
      if (guard) prepare(w,e);
      else launch(w,e,spec);
    }
  } else if (e.state==='dodge') {
    const u=f*f*(3-2*f);
    walk(e,e.from+e.travel*u-e.x);
    e.lift=Math.sin(f*Math.PI)*(e.kind==='watch' ? 19 : e.kind==='gun' ? 3 : 6);
    if (f>=1) {
      e.lift=0;
      prepare(w,e);
    }
  } else if (e.state==='live') {
    if (e.flank) {
      flank(w,e);
      if (e.state!=='live') return;
    } else if (e.kind==='gun') {
      if (e.retort && e.burst===1 && e.elapsed>=secondPulse) fire(w,e);
    } else {
      swing(w,e,f,spec);
      if (e.state!=='live') return;
    }
    if (f>=1) settle(w,e,spec);
  } else if (f>=1) {
    e.focus=null;
    acquire(w,e,kit,dt);
  }
}
