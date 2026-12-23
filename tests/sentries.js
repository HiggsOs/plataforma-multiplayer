import assert from 'node:assert/strict';
import { createMission, posts } from '../src/campaign/story.js';
import { practice } from '../src/campaign/duels.js';
import { hitEnemy, protectedSide, updateShots } from '../src/campaign/combat.js';
import { center, feet } from '../src/campaign/techniques.js';
import { evades, move, sentinels, phaseTime, lockTime, secondPulse, barrel } from '../src/campaign/stances.js';
import { approach, attempt, simulator, team } from './sentry-pilot.js';

const kinds=Object.keys(sentinels);
for (const kind of kinds) for (const char of [0,1,2,3]) {
  for (const mode of ['stationary','hold','mash','parry']) {
    const key=[kind,char,mode].join(' ');
    const {e,p,w,events,states,inputs}=attempt(kind,char,mode,(w,e)=>{
      assert(e.x>=e.left && e.x<=e.right,key);
      assert(e.lift==null || e.lift>=0 && e.lift<=19,key);
      if (e.state==='aim' && e.retort) assert(e.duration>=.4,key);
      assert(w.shots.every(s=>Number.isFinite(s.x+s.y+s.vx+s.vy)),key);
    });
    assert(inputs.length<1200,key);
    assert.equal(e.max,{watch:39,gun:43,shield:62}[kind]);
    if (mode==='parry') {
      assert.equal(p.hp,p.capacity,key);
      assert.equal(e.state,'down',key);
      for (const sound of ['block','answer','parry','counter','collapse']) assert(events.has(sound),key+' '+sound);
      assert(states.has('stun'),key);
      assert.equal(w.spar.hits,0);
      assert.equal(w.progress.fallen[e.id],e.x/32);
      assert(!w.request);
    } else {
      assert(p.dead && e.hp>0 && w.resetPending,key);
      assert.equal(w.spar.hits,p.capacity,key);
      if (mode!=='stationary') assert(events.has('answer'),key);
    }
  }
}
console.log('✓ 36 intentos frontales fallidos y 12 victorias sin daño al parar los contraataques');

// Alternativas sin parada. Saltar la garra y caer en picado sobre ella
// o pasar por detrás del pistón durante la preparación.
for (const kind of ['watch','shield']) for (const char of [0,1,2,3]) {
  const w=practice(kind,team(char)), tick=simulator(w);
  const p=w.players[0], e=w.spar.enemy, sounds=new Set();
  w.onSound=id=>sounds.add(id);
  let jumped=null, dived=false;
  for (let i=0;i<480 && e.hp;i++) {
    const dx=e.x-center(p);
    const h=approach(p,e,kind==='shield' ? 41 : 46);
    const remaining=e.state==='aim' ? e.duration-e.elapsed : Infinity;
    if (kind==='shield') {
      if (remaining<.074 && !p.dashCd) tick({dash:true,left:dx<0,right:dx>0});
      else tick(p.dash ? {} : {...h,power:true});
      continue;
    }
    if (jumped!=null && p.onGround && i-jumped>27) { jumped=null; dived=false; }
    if (jumped==null && remaining<.17) {
      jumped=i;
      tick({...h,jump:true});
    } else if (jumped!=null && !p.onGround) {
      if (!dived && feet(p)<e.y-51) {
        const drift=dx-p.vx*.075;
        h.left=drift< -6; h.right=drift>6;
        if (Math.abs(dx)<30 && i-jumped>18 && e.state!=='aim') {
          dived=true;
          tick({...h,down:true,power:true});
          continue;
        }
      }
      tick({...h,jump:!dived,power:dived && p.vy<0 && !p.attack?.dive});
    } else tick({...h,power:true});
  }
  assert(!e.hp && !w.spar.hits,kind+' '+char);
  assert(!sounds.has('parry'));
  assert(sounds.has(kind==='watch' ? 'dive' : 'dash'));
}
console.log('✓ ocho victorias mediante salto, picado y esquiva sin usar la parada');

for (const kind of kinds) {
  const w=practice(kind,team(0)), tick=simulator(w);
  const p=w.players[0], e=w.spar.enemy;
  // Conservar una grieta de varios fotogramas en el paso atrás, incluso
  // para la máquina pesada. Un pulso que falla sigue por el pasillo.
  for (let i=0;i<120 && !evades(e,-e.dir);i++) tick({...approach(p,e,46),power:true});
  assert(evades(e,-e.dir) && !evades(e,e.dir),kind);
  assert(e.travel*e.dir<0 && e.lift>0);
  const shot={owner:p,x:e.x+3*e.dir,y:e.y-e.h/2-e.lift,vx:-180*e.dir,vy:0,life:.7,power:18};
  w.shots.push(shot);
  updateShots(w,1/60);
  assert(w.shots.includes(shot) && e.hp===e.max);
  w.shots=[];
  while (e.state==='dodge') tick();
  assert(e.state==='aim' && e.lift===0,kind);
  if (!e.retort) {
    assert.equal(kind,'gun');
    assert(!hitEnemy(w,e,p,3,-e.dir));
    tick();
    assert.equal(e.state,'aim');
    assert(e.retort);
  }
  const duration=e.duration;
  for (let i=0;i<4;i++) assert(!hitEnemy(w,e,p,12,-e.dir));
  assert.equal(e.duration,duration,'un impacto repetido no reinicia el aviso');
  assert(protectedSide(e,-e.dir) && !protectedSide(e,e.dir));
  assert(hitEnemy(w,e,p,3,e.dir));
  assert(hitEnemy(w,e,p,5,-e.dir,{dive:true}));
  assert.equal(e.hp,e.max-8);
  // La preparación de la réplica se detiene durante la pausa del impacto.
  const elapsed=e.elapsed;
  tick(); assert.equal(e.elapsed,elapsed);
  while (e.state==='aim') tick();
  assert.equal(e.state,'live');
  assert.equal(e.series,1);
}
console.log('✓ esquiva física, pulso que sigue de largo, flanco, golpe vertical y un aviso por serie');


{
  const w=practice('gun',team(1)), tick=simulator(w);
  const p=w.players[0], e=w.spar.enemy;
  const shots=[], times=[];
  for (let i=0;i<140 && !(e.state==='aim' && e.retort && phaseTime(e)>=lockTime);i++) tick({power:true});
  assert(e.retort && e.state==='aim');
  const locked=barrel(e);
  const initialX=center(p);
  for (let i=0;i<110 && e.state!=='recover';i++) {
    tick({jump:i<23 || i>=31,right:i<13});
    for (const s of w.shots) if (s.source===e && !shots.includes(s)) { shots.push(s); times.push(w.t); }
    assert.deepEqual(barrel(e),locked);
  }
  assert(center(p)>initialX+25 && shots.length===2);
  assert(shots.every(s=>s.vx===locked.ux*move(e).speed && s.vy===locked.uy*move(e).speed));
  assert(Math.abs(times[1]-times[0]-secondPulse)<1/60);
  assert.equal(e.state,'recover');
  assert(!protectedSide(e,-e.dir));
  assert.equal(w.spar.hits,0);
}

{
  const w=practice('gun',team(3)), tick=simulator(w);
  const p=w.players[0], e=w.spar.enemy;
  const sounds=new Set();
  w.onSound=id=>sounds.add(id);
  for (let i=0;i<220 && e.hp;i++) {
    if (e.state==='aim' && e.duration-e.elapsed<.33 && !p.specialCd) tick({special:true});
    else tick(e.hp<e.max ? {...approach(p,e,50),power:true} : {});
  }
  assert(sounds.has('bend') && sounds.has('counter') && sounds.has('implode'));
  assert.equal(w.spar.hits,0);
  assert.equal(e.hp,0,'Limen devuelve el pulso con su campo y lo detona');
}
{
  const w=practice('shield',team(0)), tick=simulator(w);
  const p=w.players[0], e=w.spar.enemy;
  for (let i=0;i<100 && e.state!=='stun';i++) {
    const special=!!(p.chain && p.combo===1);
    tick({...approach(p,e,43),special,power:!special});
  }
  assert(e.state==='stun' && e.hp===e.max-29);
  assert.equal(w.spar.hits,0);
}
console.log('✓ dos pulsos en la trayectoria anunciada, campo vectorial y ariete cargado');

for (const [zone,step] of [[0,'seal'],[1,'robot'],[1,'beacon']]) {
  for (const roster of [team(0),team(0,1),team(0,1,2,3)]) {
    const w=createMission({step,anchor:'civil'},roster), tick=simulator(w);
    const pair=w.enemies.filter(e=>w.active(e));
    assert.equal(pair.length,2);
    const midpoint=(pair[0].x+pair[1].x)/2;
    const close=pair.find(e=>e.kind!=='gun');
    for (const p of w.players) {
      p.x=midpoint-p.w/2;
      p.y=close.y-p.h;
      p.baseY=close.y;
    }
    const seen=new Set();
    let together=false;
    for (let i=0;i<370 && !w.resetPending;i++) {
      tick();
      const engaged=pair.filter(e=>e.focus);
      assert.equal(new Set(engaged.map(e=>e.focus)).size,engaged.length);
      if (engaged.length>1) together=true;
      for (const e of engaged) seen.add(e.kind);
      if (seen.size===2 && (together || roster.length===1)) break;
    }
    assert.equal(seen.size,2,step+' / '+roster.length);
    assert.equal(together,roster.length>1);
    assert.deepEqual(pair.map(e=>e.kind),posts[zone].filter(a=>a[1]===step).map(a=>a[0]));
  }
}
console.log('✓ esclusa, taller y baliza se reparten los blancos con uno, dos y cuatro operativos');
