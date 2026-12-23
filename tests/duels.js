import assert from 'node:assert/strict';
import { practice } from '../src/campaign/duels.js';
import { arenas, attackRegions, moves, series, expertSeries } from '../src/campaign/boss-patterns.js';
import { center, hitEnemy } from '../src/campaign/combat.js';
import { createMission } from '../src/campaign/story.js';
import { driveDuel } from './duel-pilot.js';

const solo=char=>[{char,device:'kbL'}];
const noButtons={ctrl:()=>({held:{},pressed:{}})};
const group=n=>Array.from({length:n},(_,char)=>({char,device:'pad'+char}));
const teams=[solo(0),solo(1),solo(2),solo(3),group(2),group(3),group(4)];

// La partida completa también se recorre en campaign.js. Aquí se repite
// cada sala desde el menú, sin dron adicional ni reparación de Sisu.
function verify(step,players,expert) {
  const w=practice(step,players,expert), b=w.duel, phases=new Set(), cues=new Set(), live=new Set();
  const expected=new Set((expert ? expertSeries : series)[b.kind].flat(2));
  const hp=w.enemies.filter(e=>w.active(e)).map(e=>e.max);
  const gate=w.gates.find(g=>g.key===step);
  let prev=b.state, prepared, finish=0, parries=0, strikes=0;
  const pins=w.enemies.filter(e=>e.kind==='pin');
  w.onSound=id=>{ cues.add(id); if (id==='parry') parries++; if (id==='spike') strikes++; };
  driveDuel(w,()=>{
    phases.add(b.phase);
    assert(w.players.every(p=>p.hp===p.capacity),'el daño se puede evitar');
    assert(!gate.open || w.duelOver);
    assert.equal(gate.open,!!w.request);
    assert(Number.isFinite(w.camera.zoom) && w.camera.zoom>0);
    assert.equal(b.state==='recover' && pins.some(e=>e.hp>0),pins.some(e=>e.exposed));
    if (b.state==='aim') {
      if (prev!=='aim') prepared=b.move;
      assert(b.regions.length && b.regions.every(z=>!z.active));
      if (b.move==='iris') assert.equal(b.targetX!==arenas.boss.center,expert);
    }
    if (b.state==='live') {
      assert.equal(b.move,prepared);
      assert.deepEqual(b.regions,attackRegions(b));
      if (b.regions.some(z=>z.active)) live.add(b.move);
    }
    if (b.state==='turn' && b.kind==='boss') assert.equal(b.hp,Math.ceil(b.max*(b.phase===2 ? .65 : .3)));
    if (b.state==='stun') assert(!b.queue.length && !b.regions.length);
    if (b.state==='down') finish++;
    prev=b.state;
  });
  assert(w.request && w.duelOver && gate.open);
  assert.equal(w.deaths,0);
  assert.equal(b.hits,0);
  assert(finish>=Math.floor(arenas[b.kind].end*60));
  assert.deepEqual(live,expected);
  assert.deepEqual([...phases],step==='witness' ? [1,2] : [1,2,3]);
  for (const move of live) assert(cues.has(moves[move].cue) && cues.has(moves[move].hit));
  if (step==='prototype') assert(parries>=2 && strikes>=10);
  else assert.equal(cues.has('echo'),expert);
  // Al recargar durante la caída del jefe, el chasis conserva la posición
  // y la salida se abre. Ni la caída ni el combate deben reiniciarse.
  const saved=createMission(w.progress,players);
  assert(saved.duelOver && saved.gates.find(g=>g.key===step).open);
  for (const e of saved.enemies.filter(e=>saved.active(e))) {
    assert.equal(e.state,'down');
    assert.equal(e.x,w.enemies[e.id].x);
  }
  return {hp,time:w.fxTime};
}
for (const step of ['witness','prototype']) for (const players of teams) {
  const normal=verify(step,players,false);
  const expert=verify(step,players,true);
  assert.deepEqual(expert.hp,normal.hp);
  assert(expert.time>normal.time);
}
console.log('✓ 28 duelos en dos dificultades con los cuatro operativos y equipos de 2 a 4, ocho ataques evitables y salidas tras la animación');

for (const step of ['witness','prototype']) {
  const w=practice(step,group(2)), b=w.duel, [p,ally]=w.players;
  const e=w.enemies.find(e=>w.active(e));
  const room=arenas[b.kind];
  // Fijar la primera entrada para aislar los límites y el blindaje.
  p.x=room.start;
  w.update(1/60,noButtons);
  assert(b.engaged && b.inside.has(p.slot) && !b.inside.has(ally.slot));
  const hp=e.hp;
  assert(!hitEnemy(w,e,p,900,1,{dive:true}));
  p.x=room.left-2;
  w.update(1/60,noButtons);
  assert.equal(p.x,room.left);
  assert(center(ally)<room.left);
  for (let i=0;i<390 && b.state!=='recover';i++) w.update(1/60,noButtons);
  assert.equal(b.state,'recover');
  assert(!hitEnemy(w,e,ally,900,1));
  assert.equal(e.hp,hp);
  assert(hitEnemy(w,e,p,900,1));
  if (step==='prototype') {
    assert.equal(b.phase,2);
    assert.equal(b.hp,Math.ceil(b.max*.65));
    assert(!hitEnemy(w,e,p,900,1,{counter:true}));
    const time=b.elapsed;
    w.update(1/60,noButtons);
    assert.equal(b.elapsed,time,'la pausa de impacto conserva el reloj de ataque');
  } else {
    const other=w.enemies.find(q=>q.kind==='pin' && q.hp);
    assert(!hitEnemy(w,other,p,900,1),'el segundo anclaje se protege al romper el primero');
    const restart=createMission(w.progress,solo(1));
    assert.equal(restart.duel.phase,2);
    assert.equal(restart.enemies[e.id].hp,0);
    assert(!restart.duelOver);
  }
}
console.log('✓ acceso de aliados, blindaje, pausas de impacto y protección frente a saltos de fase');

for (const step of ['witness','prototype']) {
  const w=practice(step,solo(0)), p=w.players[0];
  for (let i=0;i<3200 && !w.resetPending;i++) {
    const held={right:i<55,power:true};
    w.update(1/60,{ctrl:()=>({held,pressed:{}})});
  }
  assert(w.resetPending && p.dead && !w.request,'mantener el ataque sin esquivar no basta');
  for (let i=0;i<88;i++) w.update(1/60,noButtons);
  assert(!p.dead && !w.duel.engaged && !w.duel.regions.length);
  assert.equal(p.hp,p.capacity);
}
console.log('✓ quedarse quieto atacando lleva a la derrota y el punto de control limpia las zonas de daño');
