import assert from 'node:assert/strict';
import { stages, crew, createMission, checkpoint, encounter, initial, readProgress, saveKey, platforms } from '../src/campaign/story.js';
import { T } from '../src/game/tiles.js';
import { advanceMotion, pose } from '../src/campaign/motion.js';
import { run } from './campaign-run.js';

for (const anchor of ['civil','archive']) for (const k17 of ['sisu','reset','left']) {
  for (let char=0;char<crew.length;char++) {
    const {sounds,phases,progress}=run(char,anchor,k17);
    assert.deepEqual([...phases],[1,2,3]);
    assert.equal(progress.anchor,anchor);
    assert.equal(progress.k17,k17);
    assert.equal(progress.step,'end');
    assert(sounds.has('parry') && sounds.has('collapse'));
    assert.deepEqual(Object.keys(progress.fallen).filter(id=>/^\d+$/.test(id)),['0','1','2','3','4']);
    for (const id of ['manifest','focus','paired','print','signal',k17==='reset' ? 'drain' : 'crane',
      k17==='left' ? 'power' : 'roots',anchor==='civil' ? 'buoyA' : 'starA']) assert(progress.marks.includes(id),id);
  }
}
console.log('✓ 24 recorridos completos con controles, combate y tres fases del Prototipo');

const endings = new Set();
function walk(p) {
  const event = encounter(p, 'Kaiku');
  if (p.step === 'end') {
    assert(!event.options);
    endings.add(event.lines.map(([,text]) => text).join(' '));
    return;
  }
  for (const [,change] of event.options) {
    const next = { ...p, ...change };
    Object.defineProperty(globalThis, 'localStorage', {configurable: true, value: {
      getItem: key => key === saveKey ? JSON.stringify(next) : null,
    }});
    assert.equal(JSON.stringify(readProgress()),JSON.stringify(next));
    const roster = crew.map((_,char) => ({char, device: 'pad'+char}));
    const live = createMission(p, roster);
    if (stages[p.step].time && !stages[next.step].time) {
      assert.equal(next.step, 'clock');
    } else {
      checkpoint(live,next);
      const reloaded = createMission(next,roster);
      assert.deepEqual(live.level.cells,reloaded.level.cells);
      for (const [x,y,n] of platforms(next)) for (let i=x;i<x+n;i++)
        assert(live.level.standable(i*T,y*T));
    }
    walk(next);
  }
}
walk(initial);
assert.equal(endings.size,6);
globalThis.localStorage.getItem = () => '{"step":"radio","anchor":"archive","k17":"invalid"}';
assert.deepEqual(readProgress(), initial);
globalThis.localStorage.getItem = () => '{';
assert.deepEqual(readProgress(), initial);
console.log('✓ seis variantes del cierre, guardados, colisiones y recuperación de datos inválidos');

{
  const roster=crew.map((_,char) => ({char,device:'pad'+char}));
  const w=createMission({step:'box'},roster);
  const p=w.players[0];
  for (const d of w.drones) {
    p.x=d.home-p.w/2; p.y=d.base-p.h;
    w.update(1/60,{ctrl:device=>({held:{},pressed:{down:device===p.device}})});
    assert(d.fixed && d.flight>0);
    for (let i=0;i<20;i++) w.update(1/60,{ctrl:()=>({held:{},pressed:{}})});
  }
  assert(w.players.every(q=>q.capacity===6));
  assert.equal(w.progress.rescued,7);
  globalThis.localStorage.getItem=()=>JSON.stringify(w.progress);
  const loaded=createMission(readProgress(),roster);
  assert(loaded.drones.every(d=>d.fixed && d.x===d.dest));
  assert(loaded.players.every(q=>q.hp===6));
  const guard=createMission(initial,roster).enemies[0];
  const save={step:'bridge',fallen:{0:9.75}};
  globalThis.localStorage.getItem=()=>JSON.stringify(save);
  const savedWorld=createMission(readProgress(),roster);
  assert(guard.hp>0);
  assert.equal(savedWorld.enemies[0].state,'down');
  assert.equal(savedWorld.enemies[0].x,9.75*T);
  assert(savedWorld.cleared('bridge'));
  assert(!savedWorld.level.standable(22*T,10*T));
  checkpoint(savedWorld,{...save,step:'lock'});
  assert(savedWorld.level.standable(22*T,10*T));
  const operator=savedWorld.players[0];
  savedWorld.knockOut(operator);
  for (let i=0;i<80;i++) savedWorld.update(1/60,{ctrl:()=>({held:{},pressed:{}})});
  assert(operator.dead && operator.aid,'un aliado sigue esperando ayuda junto al puente');
  for (let i=0;i<60;i++) savedWorld.update(1/60,{ctrl:device=>({held:{down:device==='pad1'},pressed:{}})});
  assert(!operator.dead && operator.hp===2 && operator.invuln>1);
  assert.equal(savedWorld.enemies[0].x,9.75*T);
}
console.log('✓ drones, carga adicional, chasis y recuperación del grupo local');

for (let i=0;i<crew.length;i++) {
  const world = createMission(initial,[{ char:i, device:'kbL' }]);
  const p = world.players[0];
  let landed = false;
  for (let f=0;f<140;f++) {
    const jump = f===9 || (i===1 && f===28);
    world.update(1/60,{ctrl:()=>({held:{jump:true},pressed:{jump}})});

    if (i===1 && f===28) assert.equal(p.motion.kick,1);
    if (p.motion.land>0) landed=true;
    const rig = pose(p.motion,i,world.t,p);
    for (const l of rig.legs) {
      const upper = Math.hypot(l.kneeX-l.hipX,l.kneeY-l.hipY);
      const lower = Math.hypot(l.ankleX-l.kneeX,l.ankleY-l.kneeY);
      assert(Math.abs(upper-49)<.001 && Math.abs(lower-49)<.001);
      assert(l.ankleY <= -9.999, 'el tobillo permanece encima del suelo');
    }
  }
  assert(landed, 'amortiguar la caída de ' + crew[i].name);
  const a = {}, b = {};
  const running = { ...p, onGround:true, vx:p.char.speed };
  for (let j=0;j<60;j++) advanceMotion(a,running,i,1/60);
  for (let j=0;j<120;j++) advanceMotion(b,running,i,1/120);
  assert(Math.abs(a.phase-b.phase)<.0001);
}
console.log('✓ articulaciones, apoyo, doble salto, aterrizajes y cadencia de carrera');
