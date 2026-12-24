import assert from 'node:assert/strict';
import { T } from '../src/game/tiles.js';
import { createMission,readProgress,saveKey,revisit,remember,encounter } from '../src/campaign/story.js';
import { districts,passages,marks,finds,has,ready,endOf } from '../src/campaign/districts.js';
import { nearbySite,waypoints,guardian } from '../src/campaign/explore.js';
import { center,feet } from '../src/campaign/techniques.js';

const team=[0,1,2,3].map(char=>({device:'pad'+char,char}));
const solo=team.slice(0,1);
const historic={step:'lock'};
const future={step:'beacon',anchor:'civil',k17:'sisu'};
function load(raw) {
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:key=>key===saveKey ? JSON.stringify(raw) : null,
  }});
  return readProgress();
}
function tick(w,n=1,pressed={},device='pad0') {
  for(let i=0;i<n;i++) w.update(1/60,{ctrl:d=>({held:{},pressed:i===0 && d===device ? pressed : {}})});
}
function arrive(w,i,{x,y}) {
  const p=w.players[i];
  Object.assign(p,{x:x*T-p.w/2,y:y*T-p.h,baseY:y*T,onGround:true,vx:0,vy:0});
  assert(w.level.standable(x*T,y*T),'suelo para '+[w.room,x,y]);
}
function interact(w,id) {
  const d=[...w.devices,...w.exits].find(d=>d.id===id);
  assert(d,'existe '+id);
  arrive(w,0,d);
  assert.equal(nearbySite(w,w.players[0])?.id,id);
  tick(w,d.target ? 32 : 20,{down:true});
  assert(!w.request,'interacción local y avance de historia independientes');
}
function make(entry,known=[],roster=solo) {
  const save=districts[endOf(entry).room]?.zone ? future : historic;
  return createMission({...save,entry,marks:known},roster);
}

// Todos los extremos, incluidas las salidas al muelle. Dos jugadores pulsan
// a la vez en el centro. Solo se debe procesar una transición.
assert.equal(new Set(passages.map(d=>d.id)).size,passages.length);
for (const link of passages) for (const i of [0,1]) {
  const data={...(districts[link.ends.find(e=>e.room!=='dock').room].zone ? future : historic),
    step:link.at,marks:[...marks],entry:link.id+i};
  const w=createMission(load(data),team);
  const {x,y}=link.ends[i];
  for (const p of w.players) {
    assert.equal(feet(p),y*T);
    assert(Math.abs(center(p)-x*T)<2*T);
    assert(w.level.standable(center(p),feet(p)));
    p.hp=3;
  }
  for (const d of w.devices) assert(w.level.standable(d.x*T,d.y*T),d.id);
  const entry=w.progress.entry;
  w.update(1/60,{ctrl:()=>({held:{},pressed:{down:true}})});
  tick(w,31);
  assert.equal(w.progress.entry,link.id+(1-i),'cruce de '+entry);
  assert(w.dirty && !w.transit);
  assert(w.players.every(p=>p.hp===3 && !p.dead));
  const restored=createMission(load(w.progress),team);
  assert.deepEqual(restored.spawn,w.spawn);
  assert.equal(restored.room,w.room);
  assert.deepEqual(restored.level.cells,w.level.cells);
  tick(restored,33,{down:true},'pad1');
  assert.equal(restored.progress.entry,entry,'ida y vuelta de '+entry);
}
console.log('✓ '+2*passages.length+' llegadas y regresos con cuatro operativos, suelo, salud y recarga de cada acceso');

{
  const old=load({step:'seal',fallen:{1:37,4:91},entry:'inlet72',marks:['toString','bad']});
  assert.deepEqual(old,{step:'seal',fallen:{1:37,4:91}});
  assert.deepEqual(load({...historic,entry:'hoist1',marks:['craneFake'],fallen:{market0:500}}),historic);
  assert.deepEqual(load({...historic,entry:'pier1'}),historic);
  assert.deepEqual(load({...historic,entry:'grove1'}),historic);
  assert.equal(ready(historic),false);
  for (const [step,name] of Object.entries({lock:'manifest',robot:'print',seal:'focus',route:'signal',beacon:'signal'})) {
    assert(!ready({step}));assert(ready({step,marks:[name]}));
  }
  const w=createMission({step:'seal',fallen:{3:87,4:93}},solo);
  arrive(w,0,{x:94.5,y:9}); tick(w,2);
  assert(!w.request && !w.gates.find(g=>g.key==='seal').open);
  assert.deepEqual(waypoints(w),['pier','gallery']);
}
{
  const w=make('bazaar1');
  interact(w,'hoist');
  assert.equal(w.room,'market');
  interact(w,'crane'); interact(w,'hoist');
  assert.equal(w.room,'hold');
  interact(w,'manifest');
  assert(!has(w.progress,'manifest'));
  const gate=guardian(w,w.devices[0]);
  assert(gate.hp && gate.kind==='watch');
  gate.hp=0; w.disable(gate);
  interact(w,'manifest'); interact(w,'roof');
  assert.equal(w.room,'light');
  interact(w,'lens');
  assert(!has(w.progress,'focus'));
  interact(w,'west'); interact(w,'west'); interact(w,'east'); interact(w,'lens');
  assert(has(w.progress,'focus'));
  interact(w,'gallery');
  assert.equal(w.room,'light','no se puede salir más allá de la esclusa cerrada');
  assert.deepEqual(waypoints(w),['roof']);
  interact(w,'roof');
  assert.deepEqual(waypoints(w),['freight']);
  interact(w,'freight');
  assert.equal(w.room,null);
  assert.equal(w.progress.step,'lock');
  assert(ready(w.progress));
}
{
  const w=make('grove1',['print']);
  assert.deepEqual(waypoints(w),['grove']);
  w.progress.free=true;
  assert.deepEqual(waypoints(w),[]);
}
{
  const w=make('inlet1');
  interact(w,'drain');
  assert(w.vents.length && w.vents.every(v=>v.off));
  w.disable(w.enemies[0]);
  const saved=load(w.progress);
  assert(saved.fallen.pumps0);
  const copy=createMission(saved,solo);
  assert(copy.vents.every(v=>v.off));
  assert.equal(copy.enemies[0].hp,0);
  copy.knockOut(copy.players[0]); tick(copy,85);
  assert(!copy.players[0].dead && copy.room==='pumps' && copy.vents.every(v=>v.off));
  assert.equal(copy.enemies[0].hp,0);
  interact(copy,'sluice'); interact(copy,'bazaar');
  assert.equal(copy.room,null);
  assert.deepEqual(copy.enemies.map(e=>e.id),[0,1,2,3,4,5,6]);
}
console.log('✓ accesos cerrados, ruta anticipada por el techo, guardados previos, averías y válvula persistente');


{
  const pair=make('canopy1',['roots'],team.slice(0,2));
  arrive(pair,0,pair.devices[0]); arrive(pair,1,pair.devices[1]); tick(pair);
  assert(has(pair.progress,'paired') && !pair.local.echo);
  const w=make('express1',['power']);
  interact(w,'print');
  assert(!has(w.progress,'print'));
  interact(w,'padR');
  assert.equal(w.local.echo.id,'padR');
  assert(!has(w.progress,'paired'));
  arrive(w,0,w.devices[0]); tick(w,2);
  assert(has(w.progress,'paired'));
  interact(w,'print');
  assert(!has(w.progress,'print'));
  const gate=guardian(w,w.devices[2]);
  assert(gate.hp && gate.kind==='shield');
  gate.hp=0; w.disable(gate);
  interact(w,'print');
  assert(has(w.progress,'print'));
  interact(w,'aerial');
  arrive(w,0,w.devices.find(d=>d.id==='starA'));tick(w);
  assert(!has(w.progress,'starA'),'la búsqueda de la niña emplea las boyas');
  interact(w,'sonar');
  assert(!has(w.progress,'signal'));
  for (const id of ['buoyA','buoyB']) {
    arrive(w,0,w.devices.find(d=>d.id===id));tick(w);
  }
  interact(w,'sonar');
  assert(has(w.progress,'signal'));
}
{
  const raw={step:'end',anchor:'archive',k17:'sisu',rescued:1,
    fallen:{0:24,2:61},past:{0:8,1:40},visits:{0:'bad',1:'inlet1'}};
  const ending=load(raw);
  assert(!ending.visits);
  const first=encounter(ending,'Kaiku');
  const garden=createMission({...revisit(ending,1),entry:'grove1'},solo);
  assert(!garden.level.standable(40*T,6*T));
  assert(!garden.exits.some(d=>d.id==='resonance'));
  const past=createMission(revisit(ending,0),solo);
  assert.equal(past.enemies[0].x,8*T);
  interact(past,'bazaar');
  for (let i=0;i<4;i++) interact(past,'bell');
  interact(past,'seed');
  interact(past,'sluice');
  interact(past,'whale');
  interact(past,'drain');interact(past,'bilge');
  interact(past,'arcade');
  tick(past,59);interact(past,'arcade');tick(past,33);
  assert.equal(past.progress.record,1);
  const guard=guardian(past,past.devices[0]);
  guard.hp=0; past.disable(guard);
  interact(past,'manifest');interact(past,'roof');interact(past,'twin');
  const saved=load(remember(ending,past.progress));
  assert.equal(saved.visits[0],'roof1');
  const present=createMission(revisit(saved,1),solo);
  assert.equal(present.enemies[0].x,24*T);
  interact(present,'grove');
  assert(present.level.standable(40*T,6*T));
  interact(present,'tree');interact(present,'resonance');
  assert.equal(present.room,'lookout');
  interact(present,'cup');
  assert(present.players[0].seated>0);
  tick(present,20,{jump:true});
  assert(!present.players[0].seated);
  interact(present,'break');interact(present,'ticket');
  const complete=load(remember(saved,present.progress));
  assert.equal(complete.step,'end');
  assert.equal(complete.record,1);
  for (const id of Object.keys(finds)) assert(has(complete,id),id);
  assert.equal(createMission(revisit(complete,0),solo).room,'light');
  assert.equal(createMission(revisit(complete,1),solo).room,'rail');
  assert.deepEqual(encounter(complete,'Kaiku'),first,'la exploración libre conserva el desenlace');
}
console.log('✓ dos soluciones para las placas, ocho hallazgos, minijuego, pasos entre épocas y vuelta al final');
