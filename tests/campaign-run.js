// Recorrido a 60 Hz con los botones reales de campaña. No modifica las
// posiciones, los puntos de vida, los tiempos de ataque ni las colisiones.
import { createMission, checkpoint, encounter, crew, initial } from '../src/campaign/story.js';
import { center } from '../src/campaign/combat.js';
import { move } from '../src/campaign/stances.js';
import { pilot } from './duel-pilot.js';

export function run(char,anchor,k17,record=()=>{}) {
  const roster=[{char,device:'kbL'}];
  let w=createMission(initial,roster), p=w.players[0], previous={}, ticks=0;
  const sounds=new Set(), phases=new Set();
  function check(ok,action) {
    if (!ok) throw Error([crew[char].name,w.progress.step,action,ticks,center(p)/32].join(' · '));
  }
  function tick(held={}) {
    const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,!!held[k]&&!previous[k]]));
    previous=held;
    check(++ticks<12000,'tiempo');
    w.onSound=id=>sounds.add(id);
    w.update(1/60,{ctrl:()=>({held,pressed})});
    check(!w.deaths,'caída');
    if (w.boss?.engaged) phases.add(w.boss.phase);
    const step=w.progress.step;
    const choice=step==='box' ? Number(anchor==='archive') : step==='robot' ? ['sisu','reset','left'].indexOf(k17) : 0;
    record({held,step,choice,request:!!w.request,ticks},w);
    if (w.request) {
      const change=encounter(w.progress,crew[char].name).options[choice][1];
      if (change.step==='clock') {
        w=createMission(change,roster);
        p=w.players[0];
      } else checkpoint(w,{...w.progress,...change});
    }
  }
  function wait(n) { for(let i=0;i<n;i++) tick(); }
  function steer(dist) {
    const dir=dist-p.vx*(p.onGround ? .055 : .084);
    return {right:dir>3,left:dir< -3};
  }
  function go(x,jump=false) {
    if (jump) {
      tick();
      while (!p.onGround || p.stun || p.useTime) tick();
    }
    for (let i=0;i<360;i++) {
      const dist=x*32-center(p);
      if (i>0 && p.onGround && Math.abs(dist)<6 && Math.abs(p.vx)<86) return;
      tick({...steer(dist),jump:jump && (i===0 || !p.onGround)});
    }
    check(false,'llegar a '+x);
  }
  function use() {
    tick();
    check(w.canUse(p),'interacción');
    tick({down:true});
    wait(19);
  }
  function jump(...xs) { for(const x of xs) go(x,true); }
  function danger() {
    const incoming=w.shots.some(s=>!s.owner && (s.x-center(p))*s.vx<0 && Math.abs(s.x-center(p))<45);
    const swing=w.enemies.some(e=>{
      const dx=(center(p)-e.x)*e.dir;
      if (!w.active(e) || dx<0 || !e.hp) return false;
      if (!['watch','shield'].includes(e.kind)) return false;
      const {reach}=move(e);
      return e.state==='aim' && e.duration-e.elapsed<.08 && dx<=reach+12 ||
        e.state==='live' && dx<=reach+25;
    });
    return (incoming || swing) && p.onGround && !p.stun && !p.parryCd;
  }
  function fight() {
    for (let i=0;i<1200;i++) {
      const e=w.enemies.find(e=>w.active(e) && e.hp);
      if (!e) return;
      const dx=e.x-center(p), dir=Math.sign(dx)||1;
      const range=char===1 ? 120 : 48;
      const held=steer(dx-dir*range);
      if (Math.abs(dx)<range+12) {
        held.left=dir===-1 && p.facing!==dir;
        held.right=dir===1 && p.facing!==dir;
        held.power=true;
      }
      if (danger()) { held.down=true; held.power=false; }
      tick(held);
    }
    check(false,'combate');
  }
  function duel() {
    const play=pilot();
    while (w.duel) tick(play(w,p));
  }

  wait(15);
  fight(); go(14.5); use();
  go(31.5); fight(); go(44.5); use();
  jump(49.2); go(52); jump(56.5); fight();
  go(68.5); jump(74.5); go(78.3); jump(83.6); fight();
  go(94.8); duel();
  go(122); wait(44); use();
  go(8.5); use();
  go(10.7); jump(15.5); fight();
  go(26.5); jump(31.5); go(40.57); use();
  if (k17==='sisu') {
    jump(38,32.4); use();
    go(40.6); use();
  }
  go(43.2); jump(48.67); go(52); jump(56.34);
  if (p.ground?.oneway) { tick(); tick({down:true,jump:true}); wait(23); }
  fight();
  if (anchor==='archive') { go(61.8); jump(65,69.4); }
  else go(70.5);
  use();
  duel();
  go(97.2); jump(102.26); go(105.1); use();
  check(w.progress.step==='end','final');
  return {sounds,phases,progress:w.progress};
}
