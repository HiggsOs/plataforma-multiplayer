// Recorrido a 60 Hz con los botones reales de campaña. No modifica las
// posiciones, los puntos de vida, los tiempos de ataque ni las colisiones.
import { createMission, checkpoint, encounter, crew, initial } from '../src/campaign/story.js';
import { center, feet } from '../src/campaign/combat.js';
import { nearbySite } from '../src/campaign/explore.js';
import { move } from '../src/campaign/stances.js';
import { pilot } from './duel-pilot.js';

export function run(char,anchor,k17,record=()=>{},{pumps=k17==='reset',rail=k17==='left'}={}) {
  const roster=[{char,device:'kbL'}];
  let w=createMission(initial,roster), p=w.players[0], previous={}, ticks=0;
  const sounds=new Set(), phases=new Set();
  function check(ok,action) {
    if (!ok) throw Error([crew[char].name,w.progress.step,w.room,action,ticks,center(p)/32,feet(p)/32].join(' · '));
  }
  function tick(held={}) {
    const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,!!held[k]&&!previous[k]]));
    previous=held;
    check(++ticks<24000,'tiempo');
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
        const {entry,fallen,...history}=w.progress;
        w=createMission({...history,...change,past:fallen},roster);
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
  function site(id) {
    tick();
    while (p.stun || p.useTime || w.freeze>0) tick();
    const item=nearbySite(w,p);
    check(item?.id===id,'usar '+id);
    tick({down:true});
    wait(item.target ? 32 : 19);
    if (item.target) check(w.progress.entry===item.key,'cruzar '+id);
  }
  function drop() {
    tick();
    check(p.ground?.oneway,'bajar');
    tick({down:true,jump:true});
    do tick(); while(!p.onGround);
  }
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
  function fight(only) {
    for (let i=0;i<1200;i++) {
      const e=w.enemies.find(e=>w.active(e) && e.hp && (only==null || e.id===only));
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
  function plaza(garden) {
    go(5.8); jump(9);
    if (garden) {
      jump(6.2,3.9,7.4); go(10); site('roots');
      go(16);
    } else {
      go(10.8); jump(14,18);
    }
    go(18.5); jump(22); go(25.3); jump(28.5);
    if (garden) { go(29.3); jump(34.3); }
    else { go(30); site('crane'); }
    go(36.6); go(38); jump(41.3,44.5); go(46);
    if (!garden || !pumps) site(garden ? 'tree' : 'seed');
    go(53.3);
    if (garden) { jump(56.8); go(58); site('canopy'); }
    else { go(58); site('hoist'); }
  }
  function dockyard() {
    if (pumps) {
      go(31.5); site('inlet');
      go(54.5); jump(51.4); go(48); jump(44.5); go(42.6); jump(37.8); go(32.5);
      drop(); go(29); drop(); go(24); site('drain');
      go(18); jump(15,11); go(6); go(3); site('bilge');
      go(63.8); jump(60.5); go(56.6); jump(53.5); go(52.5); jump(49.1);
      go(42); jump(38.7,35.6);
    } else {
      go(19.5); site('bazaar'); plaza(false);
      go(14); jump(17,20); go(21.5); jump(24);
      go(26.9); jump(30,33);
    }
    fight('hold2'); go(34); site('manifest');
    go(34.1); drop(); go(36); drop(); site('freight');
  }
  function lighthouse() {
    go(67.4); go(66.5); site('pier');
    go(5.5); jump(8.5,11.7,16); go(18.4);
    if (feet(p)<12*32) drop();
    fight('light2'); go(20);
    for (let i=0;i<2 && !w.progress.marks.includes('west');i++) site('west');
    jump(23.3,26.4,29.5); go(31); jump(37); go(40); site('east');
    jump(36.8,33.5,30); site('lens');
    go(34.5); go(37); jump(40.3); go(43.4); go(48.5);
    jump(51.8); go(57); site('gallery'); drop();
  }
  function records() {
    if (rail) {
      go(11); jump(16.4);
      if (feet(p)>8*32) jump(16.5);
      site('metro'); go(58.6); jump(55); site('power');
      go(52.2); jump(48.8); go(45); site('ticket');
      go(41); while (center(p)>16.1*32) tick();
      go(13.9); jump(9.5); go(3); site('express');
      go(58); jump(55.2,52); go(44); site('padR');
      go(41.5); jump(38); go(34.8); jump(31.7); fight('archive1'); go(21); jump(24.2);
    } else {
      go(4.5); site('grove'); plaza(true);
      go(6); jump(9.4); go(12.6); jump(15.5); go(21); site('padL');
      jump(24.2); fight('archive1'); go(36); go(38.7); jump(42.2); go(44);
      go(41.5); jump(38); go(34.8); jump(31.7);
    }
    go(29); site('print');
    go(30.5); drop(); go(33); site('press');
  }
  function signal() {
    go(43); site('antenna');
    go(59); jump(56);
    if (anchor==='civil') {
      go(48); fight('tower1'); go(42); jump(39.8);
      go(40.2); jump(36); go(31.6); jump(28.5); go(24);
      jump(20.6); go(16); go(13); jump(9.7); go(5); drop(); site('sonar'); jump(5,5,6);
    } else {
      go(58); jump(61,62); go(60.3); jump(57);
      go(53); go(50.6); jump(45.2); go(42); jump(39); fight('tower3');
      go(35); go(32.4); go(30); jump(26); jump(23); go(22);
      go(18); go(16.5); jump(13); go(12); site('scope');
    }
    go(7);
    // Saltos cortos para volver a pisar el tranvía sin perderlo.
    const car=w.platforms[0];
    for (const [x,duration] of [[13.5,5],[33.5,14]]) {
      while (center(p)<x*32) tick();
      let n=0;
      do {
        const dx=car.x+car.w/2-center(p);
        tick({...steer(dx+14),jump:n++<duration});
      } while(!p.onGround);
      if (feet(p)<4*32) drop();
    }
    while (center(p)<48.5*32) tick();
    go(54); jump(57); go(61); drop(); site('returnLine');
  }

  wait(15);
  fight(); go(14.5); use();
  dockyard();
  go(31.5); fight(); go(44.5); use();
  jump(49.2); go(52); jump(56.5); fight();
  lighthouse(); fight();
  go(94.8); duel();
  go(122); wait(44); use();
  go(8.5); use();
  records();
  go(10.7); jump(15.5); fight();
  go(26.5); jump(31.5); go(40.57); use();
  if (k17==='sisu') {
    jump(38,32.4); use();
    go(40.6); use();
  }
  signal();
  if (p.ground?.oneway) { tick(); tick({down:true,jump:true}); wait(23); }
  fight();
  if (anchor==='archive') { go(61.8); jump(65,69.4); }
  else go(70.5);
  use();
  duel();
  go(97.2); jump(102.26); go(105.1); use();
  check(w.progress.step==='end','final');
  return {sounds,phases,progress:w.progress,ticks};
}
