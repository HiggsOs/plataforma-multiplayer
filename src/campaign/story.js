import { T } from '../game/tiles.js';
import { World } from '../game/world.js';
import { Level } from '../game/level.js';
import { heights } from './motion.js';
import { HarborCamera } from './camera.js';
import { chapter, stages, later, crew, doors, platforms, isWalkway, zoneWidth } from './route.js';
import { center, feet, clamp, resetFighter, updateFighter, updateShots } from './combat.js';
import { createThreats, machine, updateThreats } from './threats.js';
import { arenas, state } from './boss-patterns.js';
import { capacity, rescueDrones, nearbyDrone, repair, fly } from './rescue.js';
import { districts, endOf, has, ready } from './districts.js';
import { buildSites, updateSites, useSite, roomName } from './explore.js';
import { leaveBody, rememberFloor, rescueHealth, updateAid } from './aid.js';
import { createCoils } from './coils.js';

export * from './route.js';

const guarding = step => step === 'route' ? 'beacon' : step;
const halo = '#9effeb';

function close(p,{ x,y }) {
  return !p.dead && p.onGround && Math.abs(center(p)-(x+.5)*T)<T*1.38 && Math.abs(feet(p)-y*T)<T*.6;
}

export function atTarget(world,{ step }) {
  return world.players.some(p => close(p,stages[step]));
}

export function checkpoint(world,progress) {
  const [x,y] = stages[progress.step].spawn;
  const old = world.progress;
  if (old && old.step!==progress.step && progress.entry) {
    progress={...progress};
    delete progress.entry;
  }
  world.progress = progress;
  world.spawn = { x:(x+.5)*T,y:y*T };
  world.segments = platforms(progress);
  for (const segment of world.segments) {
    const [i,j,n] = segment;
    for (let x=i;x<i+n;x++) world.level.set(x,j,isWalkway(segment) ? '=' : '#');
  }
  if (old) {
    world.changed = world.t;
    world.previous = old.step;
    world.sound('activate',world.spawn.x);
    for (const p of world.players) {
      if (p.dead) continue;
      const max = progress.step === 'prototype' || progress.step === 'witness';
      p.hp = max ? p.capacity : Math.min(p.capacity,p.hp+1);
      world.effect('ring',center(p),feet(p)-10,halo,1,.42);
    }
    if (progress.k17 && !old.k17 && progress.k17 !== 'left') {
      world.mechanic.lift = .001;
      world.sound('sisu',world.mechanic.x);
    }
    if (progress.step === 'return') world.carrier = world.user ?? 0;
  }
  world.syncDoors(0,!old);
  buildSites(world);
  world.frameArena();
}

// Extiende únicamente la partida local de campaña. La física y los controles
// que usan los mundos del editor y las salas de red siguen su propio flujo.
class Mission extends World {
  constructor(progress,roster) {
    const zone = chapter(progress.step);
    super({ rows:Array(13).fill('.'.repeat(zoneWidth(zone))) },roster);
    this.zone = zone;
    this.camera = new HarborCamera();
    this.freeze = 0;
    this.changed = -10;
    this.fxTime = 0;
    this.platforms = []; // Los compañeros pueden atravesarse durante la pelea.
    this.shots = [];
    this.effects = [];
    this.drones=rescueDrones(progress);
    this.mechanic = {
      x:(stages.robot.x+.5)*T, y:stages.robot.y*T, lift:['sisu','reset'].includes(progress.k17) ? 1 : 0,
      moving:0, facing:-1, jet:0, rescued:0,
    };
    this.carrier = 0;
    this.loadArea(progress);
    for (const p of this.players) {
      p.index = roster[p.slot].char;
      p.capacity=capacity(progress);
      p.h = heights[p.index]-3;
      p.color = crew[p.index].color;
      p.abilities = p.abilities.filter(a => a !== 'dash' && a !== 'groundPound');
      this.spawnFighter(p);
      p.invuln=0;
    }
    if (progress.k17 === 'sisu') Object.assign(this.mechanic,{ x:this.spawn.x-42,y:this.spawn.y });
    this.camera.follow(this.players,this.level,0,true);
  }

  loadArea(save) {
    this.coils=[];
    const entry=endOf(save.entry);
    this.room=entry && entry.room!=='dock' ? entry.room : null;
    if (entry) this.spawn={x:entry.x*T,y:entry.y*T};
    const plan=districts[this.room];
    if (plan) {
      this.progress=save;
      this.gates=[];
      this.segments=plan.canopy && has(save,'seed') ? [...plan.floors,...plan.canopy] : plan.floors;
      this.level=new Level({rows:Array(18).fill('.'.repeat(plan.width))});
      for (const [x,y,n] of this.segments) {
        for (let i=x;i<x+n;i++) this.level.set(i,y,y===15 ? '#' : '=');
      }
      this.boss=this.witness=null;
      this.populate();
      buildSites(this);
      this.frameArena();
    } else {
      if (this.progress) this.level=new Level({rows:Array(13).fill('.'.repeat(zoneWidth(this.zone)))});
      this.progress=null;
      this.gates=doors[this.zone].map(([key,x,y])=>({key,x,y,open:false,lift:0}));
      createThreats(this,save);
      checkpoint(this,save);
    }
    if (entry && !plan) this.spawn={x:entry.x*T,y:entry.y*T};
  }

  populate() {
    const plan=districts[this.room];
    if (!plan) return createThreats(this,this.progress);
    this.enemies=(plan.posts || []).map(([kind,...coords],i)=>
      machine([kind,this.progress.step,...coords],this.room+i,this.players.length-1,this.progress));
    const lock=plan.lock;
    if (lock && (has(this.progress,lock.device) || lock.keys.every(id=>has(this.progress,id)))) {
      // Recorriendo los dos ramales se deja sin alimentación la máquina.
      // También se respetan los lectores ya abiertos en partidas anteriores.
      Object.assign(this.enemies[lock.post],{hp:0,state:'down',elapsed:2});
    }
    this.coils=createCoils(plan,this.progress);
    const drained=this.room==='pumps' && has(this.progress,'drain');
    this.vents=(plan.vents || []).map(([x,y,period],i)=>
      ({x:x*T,y:y*T,period,clock:period*(i%2 ? .6 : .12),off:drained}));
  }

  // Se cambia de sala con el fundido cerrado. Todos llegan juntos, incluso
  // si el último jugador cayó durante el cruce. Viajar no rellena la vida.
  travel(dt) {
    const transit=this.transit;
    transit.t+=dt;
    if (!transit.arrived && transit.t>=.24) {
      transit.arrived=true;
      const {room}=endOf(transit.key);
      const save={...this.progress,entry:transit.key};
      if (room!=='dock' && !has(save,room)) save.marks=[...(save.marks || []),room];
      this.loadArea(save);
      this.shots.length=this.effects.length=this.particles.length=0;
      this.resetPending=false;
      this.freeze=this.camera.shake=0;
      for (const p of this.players) {
        const {hp,specialCd,dead}=p;
        this.spawnFighter(p);
        if (dead) leaveBody(this,p);
        else p.hp=hp;
        p.specialCd=specialCd;
      }
      if (save.k17==='sisu') Object.assign(this.mechanic,{x:this.spawn.x-42,y:this.spawn.y});
      this.camera.follow(this.players,this.level,0,true);
      this.arrival={name:roomName(room,this.zone),start:this.t};
      this.message=null;
      this.dirty=true;
    }
    if (transit.t>=.48) this.transit=null;
  }

  spawnFighter(p,at=null) {
    super.place(p);
    const slot = p.slot-(this.players.length-1)/2;
    const pos = this.spawn.x+slot*29;
    const safe = x => this.level.standable(x,this.spawn.y) &&
      !this.level.def(Math.floor((x+p.w/2)/T),Math.floor(this.spawn.y/T)-1).solid;
    p.x=(at ? at.x : safe(pos) ? pos : this.spawn.x)-p.w/2;
    if (at) p.y=at.y-p.h;
    p.facing = this.room ? (this.spawn.x>this.level.w*T/2 ? -1 : 1) : this.progress.step === 'cell' ? -1 : 1;
    p.ground=this.level.def(Math.floor(center(p)/T),Math.floor(feet(p)/T));
    p.standOn=null;
    p.seated=0;
    resetFighter(p);
    rememberFloor(this,p);
  }

  active(e) { return !!this.room || guarding(this.progress.step) === e.step; }
  cleared(step) { return !this.enemies.some(e => e.step === guarding(step) && e.hp>0); }

  get duel() {
    if (this.room) return null;
    if (this.progress.step==='prototype') return this.boss;
    if (this.progress.step==='witness') return this.witness;
    return null;
  }
  get duelOver() {
    const b=this.duel;
    return !b || (b.state==='down' && b.elapsed>=b.duration);
  }

  canUse(p) {
    const step = this.progress.step;
    return !this.progress.free && !this.room && !this.spar && ready(this.progress) &&
      !!stages[step].use && close(p,stages[step]) && this.cleared(step);
  }

  use(p) {
    if (this.transit || this.request) return false;
    const drone=nearbyDrone(this,p);
    if (drone) repair(this,drone);
    else if (this.canUse(p)) this.request=p;
    else return useSite(this,p);
    return true;
  }

  syncDoors(dt,snap=false) {
    const {step} = this.progress;
    for (const gate of this.gates) {
      const { key,x,y } = gate;
      const open = later(step,key) || ((stages[key].auto || key==='robot') && this.cleared(key) && ready(this.progress,key)
        && (key!==step || this.duelOver));
      if (snap || gate.open!==open) {
        gate.open = open;
        if (snap) gate.lift = open ? 1 : 0;
        else this.sound('door',x*T);
        for (let j=0;j<y;j++) this.level.set(x,j,open ? '.' : '#');
      }
      if (open) gate.lift=Math.min(1,gate.lift+dt*2.2);
    }
  }

  frameArena() {
    const step = this.progress.step;
    this.camera.high = !!this.room || step==='cell' || step==='return' || step==='route';
    this.camera.duel = this.duel?.engaged ? this.duel : null;
    this.camera.sentries=this.enemies.filter(e=>e.sentry && e.hp && this.active(e) && e.state!=='idle');
  }

  sound(id,x,variant=0) { this.onSound?.(id,x,variant); }
  effect(kind,x,y,color,dir,duration,extra) {
    this.effects.push({kind,x,y,color,dir,duration,life:duration,...extra});
  }
  burst(x,y,color,count,dir=0) {
    for (let i=0;i<count;i++) {
      const a = i*2.4+this.t, v = 42+Math.random()*141;
      this.particles.push({x,y,color,vx:(dir*.53+Math.cos(a))*v,vy:Math.sin(a)*v-56,life:.16+Math.random()*.29});
    }
  }
  disable(e) {
    e.state='down'; e.elapsed=0; e.duration=.65;
    this.burst(e.x,e.y-e.h*.44,'#ffe8ad',18);
    this.progress = { ...this.progress,fallen:{...this.progress.fallen,[e.id]:e.x/T} };
    this.dirty = true;
    if (e.kind==='boss') {
      state(e,'down',arenas.boss.end);
      e.shock=1;
      this.sound('silence',e.x);
      this.camera.shake=4;
    }
    if (e.kind==='pin') {
      for (const anchor of this.enemies) if (anchor.kind==='pin') anchor.exposed=false;
      this.sound('unlock',e.x);
    }
  }

  // Solo una derrota de todo el equipo reinicia el encuentro.
  knockOut(p,fall=false) {
    if (p.dead) return;
    Object.assign(p,{respawnT:1.14,fall,attack:null,dashing:false,hp:0});
    this.deaths++;
    this.sound(fall ? 'splash' : 'shutdown',center(p));
    this.effect('ring',center(p),Math.min((this.level.h-1)*T,feet(p)),p.color,1,.5);
    if (this.players.some(q=>q!==p && !q.dead)) {
      leaveBody(this,p);
      if (fall) this.effect('ring',center(p),feet(p)-13,p.color,1,.5);
      return;
    }
    p.dead=true;
    this.resetPending=true;
    for (const q of this.players) {
      q.aid=null;
      q.respawnT=1.14;
    }
  }
  hurt(p) { if (!p.dead) this.knockOut(p,true); }
  revive(p) {
    if (this.resetPending) {
      this.populate();
      this.mechanic.rescued=0;
      this.shots.length=0;
      this.resetPending=false;
    }
    const {aid,specialCd}=p;
    this.spawnFighter(p,aid && {x:center(p),y:feet(p)});
    if (aid) {
      p.hp=rescueHealth;
      p.specialCd=specialCd;
      this.burst(center(p),feet(p)-19,halo,10);
    }
    this.effect('revive',center(p),feet(p),halo,1,.58);
    this.sound('revive',center(p));
  }

  followMechanic(dt) {
    const m = this.mechanic;
    m.reset=this.progress.k17==='reset';
    m.sitting=this.progress.k17!=='sisu';
    if (m.lift) m.lift = Math.min(1,m.lift+dt*1.38);
    if (this.progress.k17!=='sisu' || m.lift<1) return;
    const p = this.players.find(p => !p.dead);
    if (!p) return;
    // Sisu acompaña a pie y usa una tobera corta en los huecos. Se queda
    // en el refugio de la entrada mientras pelea el Prototipo.
    let desired = center(p)-p.facing*51;
    if (this.duel?.kind==='boss') desired = Math.min(desired,75.2*T);
    desired = clamp(desired,T,(this.level.w-1)*T);
    const move = clamp((desired-m.x)*dt*4.8,-dt*347,dt*347);
    m.sitting=Math.abs(move)<.1;
    m.x += move;
    if (Math.abs(move)>.2) m.facing = Math.sign(move);
    m.moving += Math.abs(move)*.09;
    const floor = this.segments.find(([x,y,n]) => m.x>=x*T && m.x<=(x+n)*T &&
      (!this.room || Math.abs(y*T-p.baseY)<T));
    const y = floor ? floor[1]*T : Math.min((this.level.h-3)*T,p.baseY)-35;
    m.y += clamp((y-m.y)*dt*12,-dt*295,dt*248);
    m.jet = floor && Math.abs(y-m.y)<4 ? 0 : 1;
    if (!m.rescued && this.duel?.kind==='boss' && p.hp===1) {
      m.rescued=1;
      p.hp++;
      this.effect('ring',center(p),feet(p)-15,halo,1,.49);
      this.sound('sisu',m.x);
    }
  }

  update(dt,input) {
    this.fxTime+=dt;
    this.request=null;
    if (this.transit) return this.travel(dt);
    if (this.freeze>0) {
      // No perder un botón pulsado en los fotogramas de impacto.
      for (const p of this.players) for (const [action,press] of Object.entries(input.ctrl(p.device).pressed)) {
        if (press) p.queued[action]=true;
      }
      this.freeze-=dt;
      return;
    }
    this.time+=dt;
    this.t+=dt;
    for (const p of this.players) {
      updateFighter(this,p,input.ctrl(p.device),dt);
      if (p.dead) continue;
      // La barrera continúa por encima de la cuadrícula, incluso al combinar
      // un doble salto y una esquiva desde la pasarela alta.
      const closed=this.gates.find(g => !g.open);
      if (closed && p.x+p.w>closed.x*T) { p.x=closed.x*T-p.w; p.vx=0; }
      if (this.players.length>1) rememberFloor(this,p);
    }
    if (this.transit) return;
    if (this.room) updateSites(this,dt);
    updateShots(this,dt);
    updateThreats(this,dt);
    if (this.players.length>1 && !this.resetPending) updateAid(this,input,dt);
    this.followMechanic(dt);
    if (!this.zone && !this.room) fly(this,dt);
    this.syncDoors(dt);
    const {step}=this.progress;
    if (!this.room && stages[step].auto && this.cleared(step) && ready(this.progress)) {
      this.request = this.duelOver && this.players.find(p => !p.dead &&
        (!['yard','seal'].includes(step) || center(p)>=stages[step].x*T));
    }
    if (this.request) this.user=this.request.slot;
    for (const q of this.particles) {
      q.vy+=568*dt; q.x+=q.vx*dt; q.y+=q.vy*dt; q.life-=dt;
    }
    this.particles=this.particles.filter(q => q.life>0);
    this.effects=this.effects.filter(f => (f.life-=dt)>0);
    this.frameArena();
    const live = this.players.filter(p => !p.dead);
    this.camera.follow(live.length ? live : this.players,this.level,dt);
  }
}

export function createMission(progress,players) {
  return new Mission(progress,players);
}
