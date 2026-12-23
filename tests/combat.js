import assert from 'node:assert/strict';
import { createMission } from '../src/campaign/story.js';
import { hitEnemy, hitPlayer, updateShots } from '../src/campaign/combat.js';
import { canCast, center, feet, kits } from '../src/campaign/techniques.js';
import { training, study } from '../src/campaign/training.js';
import { practice } from '../src/campaign/duels.js';
import { pose } from '../src/campaign/motion.js';
import { pilot } from './duel-pilot.js';

const dt=1/60;
const team=(...indexes)=>indexes.map((char,i)=>({char,device:'pad'+i}));
function controls(w) {
  const previous=new Map();
  return (...inputs)=>{
    const commands=w.players.map((p,i)=>{
      const held=inputs[i] || {}, last=previous.get(p) || {};
      const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,!!held[k] && !last[k]]));
      previous.set(p,held);
      return [p.device,{held,pressed}];
    });
    const frame=new Map(commands);
    w.update(dt,{ctrl:device=>frame.get(device)});
  };
}
function wait(tick,frames,buttons={}) { for (let i=0;i<frames;i++) tick(buttons); }

// No se altera la posición ni el daño. La misma secuencia de la selección
// se reproduce con pulsaciones rápidas y lentas contra el blanco del taller.
const totals=[[3,56],[6,52],[8,66],[5,59]];
for (let char=0;char<4;char++) {
  const demo=study(char), {w,p}=demo;
  const seen=new Set();
  let airborne=false, returning=false;
  for (let j=0;j<340;j++) {
    demo.update(dt);
    if (p.lastMove) seen.add(p.lastMove);
    if (p.attack?.sky && p.attack.released && !p.onGround) airborne=true;
    if (p.turret?.returning) returning=true;
    const rig=pose(p.motion,char,w.t,p);
    assert(rig.legs.every(l=>Number.isFinite(l.ankleX) && l.ankleY<=-9.999));
    assert(rig.arms.every(a=>Number.isFinite(a.angle) && Number.isFinite(a.elbow)));
  }
  assert(seen.has(kits[char].name));
  if (char===1) assert(airborne);
  if (char===2) assert(returning);
  assert(!p.field && !p.turret);
  assert.deepEqual([w.training.hits,w.training.total],totals[char]);
  const miss=study(char);
  miss.p.x=1;
  miss.w.training.x=miss.w.training.home=300;
  for (let j=0;j<240;j++) miss.update(dt);
  assert(!miss.w.training.completed && !miss.w.training.total,'no hay combo completo al fallar el remate');
  for (const period of [8,12,18,22]) {
    const room=training(team(char)), tick=controls(room);
    for (const button of kits[char].keys) {
      tick(button==='hit' ? {power:true} : {special:true});
      wait(tick,period-1);
    }
    wait(tick,300);
    assert(room.training.completed>0);
    assert.deepEqual([room.training.hits,room.training.total],totals[char]);
    assert(!room.dirty && !room.request);
  }
}
console.log('✓ cuatro combos a cinco ritmos, daño por contacto, poses, tiro aéreo y repliegue de la torreta');

for (let char=0;char<4;char++) {
  const w=createMission({step:'clock'},team(char)), p=w.players[0], tick=controls(w);
  let casts=0;
  w.onSound=id=>{if (id===kits[char].cue) casts++;};
  w.freeze=.018;
  tick({special:true});
  wait(tick,18);
  assert.equal(casts,1,'no se pierde la técnica en la pausa de impacto');
  assert(!canCast(p));
  wait(tick,Math.ceil(kits[char].cd*60)+60,{special:true});
  assert.equal(casts,1,'un botón sostenido no repite una técnica');
  assert(canCast(p));
  tick(); tick({special:true}); wait(tick,13);
  assert.equal(casts,2);
  w.knockOut(p);
  wait(tick,80);
  assert(!p.dead && !p.attack && !p.field && !p.turret && canCast(p));
}
console.log('✓ pulsaciones durante el impacto, recargas individuales y limpieza al reconstruir al equipo');

{
  const w=training(team(0)), p=w.players[0], tick=controls(w);
  const x=center(p);
  tick({special:true,left:true}); wait(tick,39);
  assert(Math.abs(center(p)-x+48)<.01);
  p.x=3; wait(tick,120);
  tick({special:true,left:true}); wait(tick,40);
  assert.equal(p.x,0,'el ariete se detiene ante paredes');
  assert(!p.invuln || p.invuln<0);
}
{
  const w=training(team(0)), p=w.players[0], e=w.training, tick=controls(w);
  Object.assign(e,{kind:'shield',dir:-1,hp:100,max:100,state:'aim',duration:8});
  tick({special:true}); wait(tick,35);
  assert.equal(e.hp,100,'el ariete simple choca contra la guardia');
  wait(tick,95);
  p.x=e.x-p.w/2-48;
  tick({power:true}); wait(tick,12);
  tick({power:true}); wait(tick,12);
  tick({special:true}); wait(tick,20);
  assert.equal(e.hp,71);
  assert.equal(e.state,'stun');
}
{
  const w=training(team(0,2)), [p,ally]=w.players, e=w.training;
  p.x=ally.x+35; p.facing=1; p.parry=.17;
  hitPlayer(w,ally,center(p)+50,e);
  assert(ally.hp===ally.capacity && p.riposte>0 && !ally.riposte);
  p.parry=0;
  hitPlayer(w,ally,center(p)+50,e);
  assert.equal(ally.hp,ally.capacity-1);
}
console.log('✓ ariete normal y cargado, barreras y cobertura de un aliado con la parada de Indar');

{
  const w=training(team(1)), p=w.players[0], tick=controls(w);
  tick({special:true,right:true}); wait(tick,7);
  assert(!p.onGround && !p.ab.doubleJump.left && p.dashReady);
  wait(tick,40);
  assert(p.onGround && p.ab.doubleJump.left);
  wait(tick,120);
  wait(tick,12,{jump:true}); tick(); tick({jump:true});
  assert(!p.ab.doubleJump.left && !canCast(p));
  tick({special:true}); wait(tick,9);
  assert(!p.attack?.special && !p.specialCd,'el doble salto ya usó el impulso');
}
{
  const w=training(team(1)), p=w.players[0], tick=controls(w), first=w.training;
  const back={...first,home:first.home+60,x:first.home+60};
  w.enemies.push(back);
  wait(tick,29,{power:true});
  assert.equal(back.total,0);
  tick({dash:true}); wait(tick,10); wait(tick,18,{power:true});
  assert.equal(p.combo,2,'la esquiva conserva el enlace');
  const room=training(team(1)), advance=controls(room);
  const other={...room.training,home:room.training.home+63,x:room.training.home+63};
  room.enemies.push(other);
  wait(advance,54,{power:true});
  assert.equal(room.training.total,34);
  assert.equal(other.total,16,'solo el disparo perforante alcanza el segundo blanco');
}
console.log('✓ impulso compartido con el doble salto, enlace tras esquivar y perforación de Kaiku');

{
  const w=training(team(2,0)), [tsugu,ally]=w.players, e=w.training;
  hitEnemy(w,e,tsugu,18,1,{mark:true});
  assert.equal(e.mark,2);
  hitEnemy(w,e,ally,12,1);
  hitEnemy(w,e,ally,12,1);
  assert.equal(e.total,48,'una sola bonificación de 6 al primer aliado');
  assert(!e.mark);
}
{
  const w=training(team(2)), p=w.players[0], tick=controls(w);
  for (let y=0;y<10;y++) w.level.set(6,y,'#');
  tick({special:true}); wait(tick,170);
  assert.equal(p.turret.ammo,5);
  assert.equal(w.training.total,0,'no adquirir objetivos a través de una pared');
  for (let y=0;y<10;y++) w.level.set(6,y,'.');
  wait(tick,30);
  assert(w.training.total>0);
  w.knockOut(p); tick();
  assert(p.turret.returning);
}
{
  const w=training(team(2,2)), tick=controls(w);
  tick({special:true},{special:true}); wait(tick,25);
  const [p,q]=w.players;
  assert(p.turret && q.turret && p.turret!==q.turret);
  assert(p.specialCd>0 && q.specialCd>0);
  wait(tick,270);
  assert(!p.turret && !q.turret);
  assert.equal(w.training.hits,10);
}
console.log('✓ marca compartida de Tsugu, torretas independientes, línea de tiro y regreso de la unidad');

{
  const w=training(team(3)), p=w.players[0], tick=controls(w);
  w.training.home=w.training.x=center(p)-49;
  wait(tick,58,{power:true});
  assert.equal(w.training.total,13,'la órbita del segundo golpe cubre la espalda');
}
{
  const w=training(team(3)), p=w.players[0], tick=controls(w);
  const e=w.training;
  e.x=e.home=center(p)+96;
  tick({special:true}); wait(tick,30);
  assert(e.x<e.home-12);
  assert.equal(e.total,8,'un campo solo daña una vez por blanco');
  const base={x:p.field.x,y:p.field.y,vx:-96,vy:0,color:'#ff7138',life:1};
  const gun={kind:'gun',x:p.field.x+90,y:e.y,h:42};
  const regular={...base,source:gun}, boss={...base,source:{...gun,kind:'boss'}};
  w.shots.push(regular,boss);
  updateShots(w,dt);
  assert(regular.owner===p && regular.vx>0);
  assert(!boss.owner && boss.vx===-96);
  wait(tick,98);
  assert(!p.field);
}
for (const flank of [false,true]) {
  const w=training(team(3,3)), tick=controls(w);
  const e=w.training;
  if (!flank) {
    w.players[1].x=w.players[0].x-5;
    w.players[1].facing=1;
  }
  Object.assign(e,{kind:'shield',hp:100,x:240,state:'aim',duration:8});
  tick({special:true},{special:true}); wait(tick,30);
  assert.equal(e.x,240);
  assert.equal(e.hp,flank ? 92 : 100,'solo el campo lanzado desde atrás atraviesa la guardia');
}
console.log('✓ órbita de Limen, atracción, límites contra blindados y desvío exclusivo de disparos ordinarios');

for (let char=0;char<4;char++) {
  const w=training(team(char)), p=w.players[0], tick=controls(w), e=w.training;
  wait(tick,10,{right:true,jump:true});
  wait(tick,8,{jump:true});
  const height=feet(p);
  let bounced=false;
  for (let j=0;j<34;j++) {
    tick({down:true,power:!j});
    if (p.vy===-kits[char].rebound) {bounced=true;break;}
  }
  assert(bounced && feet(p)>height && !p.onGround);
  assert.equal(e.total,kits[char].dive[3]);
  if (char===1) assert(p.combo===1 && p.chain>0);
  if (char===2) assert(e.mark>0);
}
console.log('✓ picados y rebotes de los cuatro operativos con controles de salto y ataque');

// Repetir los duelos con el mismo piloto que recorre toda la campaña.
// Además de evitar los patrones, ahora usa la técnica propia en las aperturas.
for (const step of ['witness','prototype']) for (const expert of [false,true]) {
  for (let char=0;char<4;char++) for (const manual of [false,true]) {
    const w=practice(step,team(char),expert), p=w.players[0], tick=controls(w);
    const decide=pilot();
    let pressed=false, uses=0;
    w.onMove=(_,a)=>{ if (a.special) uses++; };
    for (let frame=0;frame<5400 && !w.request && !w.resetPending;frame++) {
      const held=decide(w,p), a=p.attack;
      if (held.power) {
        const link=char===3 || a?.released && a.combo===(char===2 ? 2 : 1);
        if (link && canCast(p) && p.onGround) held.special=true;
        else if (manual && a && !a.special) held.power=!pressed && a.released && a.t>=a.end-dt;
      }
      pressed=!!held.power;
      tick(held);
    }
    assert(w.request && w.duelOver && !w.deaths && !w.duel.hits && uses>0,
      [step,expert,char,manual,uses].join(' '));
  }
}
console.log('✓ 32 duelos con técnicas, ataque sostenido y manual en Normal y Desafío');
