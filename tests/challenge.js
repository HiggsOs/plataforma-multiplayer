import assert from 'node:assert/strict';
import { createMission, readProgress, saveKey } from '../src/campaign/story.js';
import { practice } from '../src/campaign/duels.js';
import { center, feet, hitPlayer, protectedSide } from '../src/campaign/combat.js';
import { coilZones } from '../src/campaign/coils.js';
import { nearbyAlly } from '../src/campaign/aid.js';
import { has } from '../src/campaign/districts.js';
import { guardian } from '../src/campaign/explore.js';
import { moves } from '../src/campaign/boss-patterns.js';
import { approach, simulator, team } from './sentry-pilot.js';
import { pilot } from './duel-pilot.js';
import { T } from '../src/game/tiles.js';

function advance(tick,n,...args) {
  for (let i=0;i<n;i++) tick(...args);
}

// En los casos aislados de posición fija, empezar sobre el mismo suelo
// que se ve en la partida. Los recorridos y duelos solo usan botones.
function stand(w,p,x,y) {
  assert(w.level.standable(x*T,y*T));
  Object.assign(p,{x:x*T-p.w/2,y:y*T-p.h,onGround:true,baseY:y*T,vx:0,vy:0});
}

for (const kind of ['watch','gun','shield']) {
  let read=0;
  for (let offset=0;offset<60;offset+=5) {
    const w=practice(kind,team(0)), tick=simulator(w), p=w.players[0], e=w.spar.enemy;
    let cues=0;
    w.onSound=id=>{ if (id==='pivot') cues++; };
    for (let i=0;i<330 && !e.flank;i++) tick({...approach(p,e,46),dash:i%60===offset,power:true});
    if (!e.flank) continue;
    read++;
    assert.equal(cues,1);
    assert.equal(e.state,'aim');
    assert(protectedSide(e,1) && protectedSide(e,-1));
    const hp=p.hp;
    for (let i=0;i<60 && e.state==='aim';i++) {
      tick({jump:e.duration-e.elapsed<.19});
      assert.equal(p.hp,hp,'el aviso no daña');
    }
    assert.equal(e.state,'live');
    advance(tick,30,{jump:true});
    assert.equal(p.hp,hp,'se puede saltar '+kind);
    assert.equal(e.state,'recover');
    assert(!protectedSide(e,1) && !protectedSide(e,-1));
    assert.equal(cues,1);
  }
  assert(read>=3,kind);
}
console.log('✓ avisos de dos flancos, salto y apertura contra las tres patrullas');

for (const [entry,mark,x,y] of [['bazaar1','crane',16.5,9],['pier1','west',14.2,9]]) {
  for (const dodge of [false,true]) {
    const w=createMission({step:'seal',entry},team(2)), tick=simulator(w), p=w.players[0];
    const coil=w.coils[0];
    stand(w,p,x,y);
    tick();
    assert.equal(coil.state,'aim');
    assert(coilZones(coil).some(z=>z.left<=0 && z.right>=0));
    for (let i=0;i<65 && coil.state==='aim';i++) {
      assert.equal(p.hp,p.capacity);
      tick({dash:dodge && !p.dashCd && coil.duration-coil.elapsed<.075,right:dodge && !!p.dash});
    }
    advance(tick,30);
    assert.equal(p.hp,p.capacity-(dodge ? 0 : 1),entry);
    const off=createMission({...w.progress,marks:[mark]},team(2));
    assert.equal(off.coils[0].state,'off');
  }
}

for (const [entry,keys,step,next] of [
  ['hoist1',['crane','drain'],'lock','roof1'],['canopy1',['roots','power'],'robot','aerial1'],
]) {
  const save={step,entry,marks:keys,...(step==='robot' ? {anchor:'civil'} : {})};
  const w=createMission(save,team(0)), tick=simulator(w);
  const d=w.devices.find(d=>d.breaker);
  assert(!guardian(w,w.devices.find(d=>['manifest','print'].includes(d.id))));
  const e=guardian(w,d);
  assert(e?.hp);
  stand(w,w.players[0],d.x,d.y);
  tick({down:true});
  assert(!has(w.progress,d.id));
  assert(w.players[0].parry,'intentar usar la consola no debe impedir la parada');
  e.hp=0; w.disable(e);
  advance(tick,24);
  tick({down:true});
  assert(has(w.progress,d.id));
  const raw={...w.progress,entry:next,marks:[...w.progress.marks,'manifest','print','signal']};
  globalThis.localStorage={getItem:key=>key===saveKey ? JSON.stringify(raw) : null};
  const reload=createMission(readProgress(),team(0));
  assert.equal(reload.coils.length,2);
  assert(reload.coils.every(c=>c.state==='off'));
}
console.log('✓ bobinas evitables, rutas alternativas e interruptores guardados en las dos épocas');

{
  const w=createMission({step:'beacon',anchor:'civil'},team(1)), tick=simulator(w);
  const e=w.enemies.find(e=>e.opener==='lunge'), p=w.players[0];
  stand(w,p,57,10);
  tick();
  assert(e.ram && e.duration===moves.lunge.prepare);
  for (let n=0;n<90 && e.state==='aim';n++) tick();
  assert.equal(e.duration,moves.lunge.active);
  for (let n=0;n<35 && e.state==='live';n++) tick({down:Math.abs(e.x-center(p))<105});
  assert.equal(e.state,'stun');
  assert.equal(p.hp,p.capacity);
}

{
  const w=createMission({step:'lock',entry:'bazaar0'},team(0,1)), tick=simulator(w);
  const [q,p]=w.players, down={down:true};
  q.specialCd=1;
  w.knockOut(q);
  advance(tick,140);
  assert(q.dead && q.aid && !w.resetPending);
  advance(tick,34,{},down);
  assert(q.aid.elapsed>.5 && !w.transit);
  tick();
  assert.equal(q.aid.elapsed,0);
  advance(tick,30,{},down);
  assert(hitPlayer(w,p,center(p)-1));
  advance(tick,6,{},down);
  assert.equal(q.aid.elapsed,0);
  advance(tick,80);
  stand(w,p,19.6,10);
  advance(tick,59,{},down);
  assert(q.dead);
  tick({},down);
  assert(!q.dead && q.hp===2 && q.invuln>1 && q.specialCd===1);
  assert(!w.transit);
  w.knockOut(q);
  advance(tick,45);
  w.knockOut(p);
  assert(w.resetPending && !q.aid);
  advance(tick,80);
  assert(!w.resetPending && w.players.every(p=>!p.dead && p.hp===p.capacity));
}
{
  const w=createMission({step:'lock',entry:'bazaar0'},team(0,1)), tick=simulator(w);
  const [p,q]=w.players;
  stand(w,q,14,10); tick();
  q.y=w.level.h*T+90; q.onGround=false;
  tick();
  assert(q.dead && w.level.standable(center(q),feet(q)));
  tick({down:true});
  advance(tick,36);
  assert.equal(w.room,'market');
  assert(q.dead && q.hp===0 && nearbyAlly(w,p)===q);
  advance(tick,60,{down:true});
  assert(!q.dead && q.hp===2);
}
console.log('✓ ensayo del ariete, interrupciones del rescate, caída al agua, cambio de sala y derrota colectiva');

// Entra con dos jugadores, uno sin defenderse. El otro busca un intervalo
// entre ataques, se acerca al compañero, lo levanta y terminan juntos.
for (let i=0;i<4;i++) for (let j=0;j<4;j++) {
  if (i===j) continue;
  const w=practice('prototype',team(i,j)), tick=simulator(w), b=w.duel;
  const [p,q]=w.players, a=pilot(), d=pilot();
  let fell=false, saved=false;
  for (let n=0;n<5400 && !w.request && !w.resetPending;n++) {
    const first=saved ? a(w,p) : {right:n<40};
    let second=d(w,q);
    if (p.dead && !q.dead) {
      fell=true;
      const gap=center(p)-center(q);
      if (['recover','stun','turn'].includes(b.state) || p.aid?.helper ||
        b.move==='lunge' && b.state==='aim' && b.duration-b.elapsed>.7) {
        second=nearbyAlly(w,q) ? {down:true} : {left:gap< -8,right:gap>8,jump:feet(p)<feet(q)-80};
      }
    }
    tick(first,second);
    if (fell && !p.dead) saved=true;
  }
  assert(w.request && saved && w.deaths===1 && p.hp===2 && q.hp===q.capacity,[i,j].join(' / '));
}
console.log('✓ las 12 parejas pueden reanimar a un compañero y derrotar al Prototipo sin reiniciar el duelo');
