import { nudge } from '../game/physics.js';
import { T } from '../game/tiles.js';
import { center, feet, clamp, hitPlayer } from './combat.js';
import { arenas, moves, series, expertSeries, state, transform, attackRegions, floorY, progressOf, curve, bounceDelay } from './boss-patterns.js';

export function setupDuel(w) {
  w.boss=w.enemies.find(e=>e.kind==='boss');
  const broken=w.enemies.filter(e=>e.kind==='pin' && !e.hp).length;
  w.witness=w.zone ? null : {kind:'witness', x:arenas.witness.center, y:6*T, phase:broken ? 2 : 1,
    state:broken===2 ? 'down':'idle',elapsed:broken===2 ? 5 : 0,duration:1};
  const b=w.boss || w.witness;
  Object.assign(b,{engaged:false,age:0,pattern:0,queue:[],regions:[],cast:0,lift:0,look:-1,
    inside:new Set(),trail:[],shock:0,hits:0});
  if (b.state==='down') {
    b.elapsed=b.duration=arenas[b.kind].end;
    b.phase=b.kind==='boss' ? 3 : 2;
  }
}

function arrive(w,b) {
  const room=arenas[b.kind];
  const members=[];
  for (const p of w.players) {
    if (p.dead) { b.inside.delete(p.slot); continue; }
    if (p.x>=room.left) b.inside.add(p.slot);
    if (!b.inside.has(p.slot)) continue;
    // Un aliado rezagado puede entrar después. Quien ya cruzó ve el cierre
    // de fase en el suelo y no puede disparar desde fuera de la sala.
    if (!b.engaged && p.x<room.left) { b.inside.delete(p.slot); continue; }
    if (p.x<room.left) { p.x=room.left; p.vx=Math.max(0,p.vx); }
    members.push(p);
  }
  if (!b.engaged && members.some(p=>center(p)>=room.start)) {
    b.engaged=true;
    state(b,'wake',b.kind==='witness' ? 1.48 : 1.66);
    w.sound(b.kind==='witness' ? 'abyss' : 'wake',b.x);
    w.message=null;
  }
  return members;
}

function windup(w,b,members) {
  if (!b.queue.length) {
    const list=(b.expert ? expertSeries : series)[b.kind][b.phase-1];
    b.queue=[...list[b.pattern++ % list.length]];
  }
  const move=b.move=b.queue.shift();
  const attack=moves[move], room=arenas[b.kind];
  const p=members[b.cast++ % members.length];
  b.dir=Math.sign(center(p)-b.x) || (b.x>room.center ? -1 : 1);
  b.fromX=b.x;
  b.targetX=clamp(center(p)+b.dir*24,b.left ?? room.left,b.right ?? room.right);
  b.targetY=feet(p)<floorY-65 ? floorY-116 : floorY-21;
  if (move==='iris') {
    // En desafío el hueco se abre al otro lado del objetivo. Desde la
    // esquina se puede llegar con la esquiva de cualquiera de los cuatro.
    const side=center(p)<room.center ? 1 : -1;
    b.targetX=room.center+(b.expert ? side*3*T : 0);
  }
  if (move==='lunge') {
    // Apartarse hacia el lado donde haya espacio para tomar carrera.
    // La marca de frenado queda fija desde el inicio. El jugador puede
    // cruzarla, saltar a la pasarela o esperar el contacto para parar.
    const x=center(p);
    if (x-b.left<6*T) b.dir=-1;
    else if (b.right-x<6*T) b.dir=1;
    b.launchX=clamp(x-b.dir*7.3*T,b.left,b.right);
    b.targetX=clamp(x+b.dir*3*T,b.left,b.right);
  }
  if (move==='grasp') {
    const x=clamp(center(p),room.left+28,room.right-28);
    b.columns=[x];
    if (b.phase===2 || b.expert) {
      const other=members[b.cast % members.length];
      let second=members.length>1 ? center(other) : 2*room.center-x;
      if (Math.abs(second-x)<112) second=x+(x<room.center ? 151 : -151);
      b.columns.push(clamp(second,room.left+28,room.right-28));
    }
  } else if (move==='rain') {
    // Cinco marcas equidistantes con un hueco libre entre cada pareja.
    const space=(room.right-room.left)/5;
    const offset=(center(p)-room.left+space)%space;
    b.columns=Array.from({length:5},(_,i)=>room.left+offset+i*space);
    if (b.dir<0) b.columns.reverse();
  }
  const accel=move==='iris' ? 0 : .072*(b.phase-1)+(b.expert ? .08 : 0);
  b.windup=attack.prepare-accel;
  state(b,'aim',b.windup);
  w.sound(attack.cue,b.x,b.phase);
}

function impact(w,b) {
  const attack=moves[b.move];
  const bounce=b.move==='sweep' && b.expert;
  state(b,'live',bounce ? 2*attack.active+bounceDelay : attack.active);
  b.shock=1;
  w.sound(attack.hit,b.x,b.phase);
  const slam=b.move==='slam';
  w.camera.shake=slam || b.move==='iris' || b.move==='pull' ? 4.3 : 1.65;
  if (slam) {
    b.x=b.targetX;
    b.lift=0;
    w.burst(b.x,floorY,'#ffb059',20);
    w.effect('land',b.x,floorY,'#ffe4a1',1,.49);
  }
}

function motion(w,b,members,dt) {
  const f=progressOf(b);
  if (b.kind==='boss') b.look+=(b.dir-b.look)*(1-Math.exp(-dt*12));
  if (b.state==='aim' && b.move==='pull') {
    const strength=(b.phase===1 ? 133 : 165)+(b.expert ? 21 : 0);
    for (const p of members) {
      if (p.dash || Math.abs(b.x-center(p))<6) continue;
      const grip=p.parry ? .1 : curve(f,0,.34);
      nudge(p,w.level,Math.sign(b.x-center(p))*strength*dt*grip,0);
    }
  }
  if (b.state==='aim' && (b.move==='slam' || b.move==='iris')) {
    const height=b.move==='slam' ? 124 : 72;
    const fall=b.move==='slam' ? curve(f,.76,1) : 0;
    b.lift=height*(curve(f,.18,.56)-fall);
    b.x=b.fromX+(b.targetX-b.fromX)*curve(f,.22,.77);
  }
  if (b.state==='live' && b.move==='iris') b.lift=72*(1-curve(f,.53,1));
  if (b.state==='live' && b.expert && b.move==='sweep' &&
    b.elapsed>=moves.sweep.active && b.elapsed-dt<moves.sweep.active) {
    w.sound('echo',b.x);
    for (const x of [arenas.witness.left,arenas.witness.right]) {
      w.effect('ring',x,b.targetY,'#ffcf9b',1,.38);
      w.burst(x,b.targetY,'#ffcf9b',8);
    }
  }
  if (b.move==='lunge') {
    if (b.state==='aim') {
      const step=curve(f,.03,.54);
      b.x=b.fromX+(b.launchX-b.fromX)*step;
      b.lift=Math.sin(step*Math.PI)*37;
    } else if (b.state==='live') {
      b.lift=0;
      b.x=b.launchX+(b.targetX-b.launchX)*curve(f,0,.93);
      if (b.elapsed<.39) b.trail.push({x:b.x,life:.15});
    }
  }
}

function damage(w,b,members) {
  if (b.state!=='live') return;
  for (const p of members) {
    const x=center(p), r=p.w*.38;
    const hit=b.regions.some(zone=>zone.active && x+r>zone.x0 && x-r<zone.x1 &&
      p.y+4<zone.y1 && feet(p)-1>zone.y0);
    if (!hit) continue;
    const parry=b.move==='lunge';
    hitPlayer(w,p,b.x,parry ? b : null);
    if (b.state!=='live') break; // Una parada corta la embestida para todos.
  }
}

function next(w,b,members) {
  switch (b.state) {
    case 'aim': return impact(w,b);
    case 'live': {
      if (b.queue.length) return windup(w,b,members);
      state(b,'recover',b.kind==='witness' ? 1.56-.12*(b.phase-1) : 1.55-.16*(b.phase-1));
      w.sound('unlock',b.x);
      if (b.kind==='boss') w.effect('ring',b.x,floorY-58,'#95f7e5',1,.43);
      break;
    }
    default:
      b.queue.length=0;
      windup(w,b,members);
  }
}

function releaseCable(w,b) {
  const intact=w.enemies.filter(e=>e.kind==='pin' && e.hp);
  if (!intact.length) {
    state(b,'down',arenas.witness.end);
    w.sound('seal',b.x);
    w.camera.shake=3.5;
    b.shock=1;
  } else if (intact.length===1 && b.phase===1) {
    transform(w,b,2);
  }
}

// El reloj simulado también gobierna las poses. Pausa, retroceso de impacto
// y una pantalla de 120 Hz conservan los mismos fotogramas de daño.
export function updateDuel(w,dt) {
  const b=w.duel;
  if (!b) return;
  b.shock=Math.max(0,b.shock-dt*3.6);
  b.trail=b.trail.filter(q=>(q.life-=dt)>0);
  if (b.state==='down') {
    b.elapsed=Math.min(b.duration,b.elapsed+dt);
    return;
  }
  const members=arrive(w,b);
  if (!b.engaged || !members.length) return;
  b.age+=dt;
  b.elapsed+=dt;
  if (b.kind==='witness' && b.state==='recover') releaseCable(w,b);
  if (b.elapsed>=b.duration && b.state!=='down') next(w,b,members);
  motion(w,b,members,dt);
  const previous=b.regions;
  b.regions=attackRegions(b);
  if (b.state==='live' && (b.move==='rain' || b.move==='grasp')) {
    for (const z of b.regions) {
      if (!z.active || previous.some(p=>p.active && p.x0===z.x0)) continue;
      const x=(z.x0+z.x1)*.5;
      const i=b.columns.indexOf(x);
      if (b.move==='rain' || i>0) w.sound(b.move==='rain' ? 'spike' : 'rend',x,i);
    }
  }
  damage(w,b,members);
  if (b.kind==='witness') {
    for (const e of w.enemies) if (e.kind==='pin') e.exposed=b.state==='recover' && !!e.hp;
  }
}
