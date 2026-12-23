import { T } from '../game/tiles.js';
import { stages, crew, later } from './route.js';
import { drawMechanic } from './android.js';
import { center, feet } from './combat.js';
import { ink, steel, brass, glowBlue, shape, line, disc, ring, box, glow, cable, beam, place, ease } from './paint.js';

const dark='#112734', clay='#93533b', gold='#fab367', bone='#eed8ae';
const pi=Math.PI;

function gate(c,g,t) {
  const u=ease(g.lift), y=-175;
  place(c,(g.x+.5)*T,g.y*T);
  // El marco permanece con la compuerta abierta. Los cierres se retraen
  // dentro del dintel y la luz del suelo cambia a verde.
  const color=g.open ? glowBlue : '#ff8056';
  box(c,-5,y-350,10,352,ink);
  box(c,-19,y-7,38,22,steel,4,ink,1.6);
  shape(c,'M-25 -6H25L19 -17H-19Z',steel,ink);
  box(c,-22,-6,44,6,dark,1,ink);
  line(c,color,1.6,-16,-5,16,-5);
  if (g.lift<1) {
    const bottom=y*u;
    box(c,-12,y+12,24,-y*(1-u),ink,2);
    box(c,-9,y+12,18,-y*(1-u),steel,2);
    line(c,brass,1.4,7,y+13,7,bottom);
    line(c,ink,4,-3,y+13,-3,bottom);
    line(c,color,1.6,-3,y+13,-3,bottom);
    box(c,-15,bottom-12,30,10,clay,1,ink);
    disc(c,0,bottom-76,12,dark,ink,1.6);
    disc(c,0,bottom-76,8,ink,color);
    line(c,color,1.8,-4,bottom-76,4,bottom-76);
  }
  box(c,-24,y-3,48,12,dark,2,ink);
  for (let i=0;i<5;i++) {
    const light=g.key==='beacon' && i<4 ? crew[i].eyes : g.key==='beacon' && !g.open ? steel : color;
    box(c,-18+i*8,y,4,6,light,.7);
  }
  if (g.open) beam(c,0,y+10,28,180,glowBlue,.12);
  else glow(c,0,y,26,color,.3+.12*Math.sin(t*3));
  c.restore();
}

function consoleBase(c,on) {
  shape(c,'M-14 0L-9 -9L-8 -26L9 -26L10 -9L14 0Z',steel);
  shape(c,'M-8 -6L-4 -21H4V-4Z',ink,null);
  line(c,on ? glowBlue : brass,1.4,-2,-13,-2,-6);
  box(c,-12,-8,24,4,clay,1,ink);
  disc(c,6,-11,1.35,bone);
}

function terminal(c,name,on,t) {
  consoleBase(c,on);
  const color=on ? glowBlue : gold;
  if (name==='radio') {
    line(c,ink,4,0,-10,0,-72);
    place(c,0,-61,-.52);
    shape(c,'M-25 -8Q-23 21 0 20Q22 21 25 -8Q1 3 -25 -8Z',brass);
    line(c,ink,2,-14,0,0,-20,13,0);
    disc(c,0,-21,3,color);
    for (let i=0;i<3;i++) {
      c.globalAlpha=.7*(1-(t*.7+i/3)%1);
      const r=9+((t*.7+i/3)%1)*39;
      ring(c,0,-21,r,r,color,1.6,0,-2.3,-.8);
    }
    c.restore();
  } else if (name==='route') {
    place(c,0,-36,0,1,1);
    for (let i=0;i<3;i++) ring(c,0,0,17,8,color,1.4,i*pi/3+t*.2);
    disc(c,0,0,4,bone,ink);
    c.restore();
  } else if (name==='beacon' || name==='box') {
    box(c,-15,-44,30,22,name==='box' ? clay : steel,4,ink,1.6);
    box(c,-10,-40,20,10,ink,2);
    line(c,color,2.1,-7,-34,-2,-34,0,-37,3,-32,6,-34);
    for (const x of [-11,7]) box(c,x,-27,4,3,brass);
    if (name==='beacon') {
      const f=(t*.71)%1;
      c.save(); c.globalAlpha=1-f;
      ring(c,0,-45,6+18*f,3+8*f,color,1.4);
      c.restore();
    }
  } else {
    box(c,-14,-40,28,20,brass,4,ink,1.5);
    box(c,-11,-37,22,14,ink,3);
    if (name==='lock') {
      c.fillStyle=color; c.font='bold 6px monospace'; c.textAlign='center';
      c.fillText('PA-04',0,-28);
    } else {
      line(c,color,1.6,-8,-28,-4,-32,4,-32,8,-28);
      line(c,color,1.6,-8,-26,-8,-33); line(c,color,1.6,8,-26,8,-33);
    }
  }
  glow(c,0,-31,24,color,on ? .24 : .53);
}

function clock(c,t,on,elapsed) {
  box(c,-12,-92,24,93,dark,4,ink);
  box(c,-17,-16,34,16,steel,2,ink);
  for (const x of [-8,-4,4,8]) line(c,brass,1,x,-58,x,-18);
  place(c,0,-100);
  disc(c,0,0,43,dark,ink,2);
  disc(c,0,0,39,ink,brass,2);
  disc(c,0,0,33,steel,'#dbb987');
  for (let i=0;i<12;i++) {
    c.rotate(pi/6);
    line(c,bone,i%3===0 ? 2 : 1,0,-31,0,i%3===0 ? -25 : -28);
  }
  const v=on ? ease(Math.min(1,elapsed*.63)) : 0;
  for (const [k,length] of [[1,19],[12,27]]) {
    place(c,0,0,-k*1.25+v*k*3.8+(on ? t*.003*k : 0));
    line(c,k===1 ? bone : gold,2,0,5,0,-length);
    c.restore();
  }
  disc(c,0,0,4,brass,ink);
  box(c,-17,10,34,11,ink,2);
  c.font='bold 9px monospace'; c.textAlign='center'; c.fillStyle=glowBlue;
  c.fillText(on ? Math.round(2472+v*147) : '····',0,19);
  if (on) glow(c,0,15,23,glowBlue,.36);
  c.restore();
}

function battery(c) {
  box(c,-6,-19,12,19,brass,2,ink);
  box(c,-3,-22,6,4,steel,1,ink);
  box(c,-4,-16,8,12,ink,2);
  box(c,-2,-14,4,8,glowBlue,1);
  glow(c,0,-9,15,glowBlue,.6);
}

function workshop(c,w) {
  const m=w.mechanic;
  const t=w.fxTime, {k17,step}=w.progress;
  const raised=ease(m.lift);
  place(c,(stages.robot.x+.5)*T,stages.robot.y*T);
  for (const i of [-1,1]) {
    box(c,i*33-5,-123,10,123,dark,1,ink);
    line(c,brass,1.6,i*33,-122,i*33,-7);
    box(c,i*33-8,-13,16,13,steel,2,ink);
  }
  cable(c,-32,-101,16,-93,71-raised*43,ink,3);
  box(c,-41,-128,82,17,dark,2,ink);
  const offset=-38-raised*48;
  box(c,-12,-114,24,114+offset,'#42565c',3,ink);
  box(c,2,-112,5,110+offset,'#90a494');
  box(c,-26,offset-22,52,22,steel,3,ink,1.4);
  box(c,-29,offset-7,58,7,brass,1,ink);
  for (let i=-3;i<=3;i++) line(c,ink,2.8,i*7-2,offset-2,i*7+2,offset-6);
  disc(c,0,offset-14,4,m.lift ? glowBlue : '#ff7951',ink,1.4);
  box(c,21,-26,14,26,ink,2);
  if (k17==='sisu') {
    place(c,28,-3); battery(c); c.restore();
  }
  c.restore();

  place(c,(stages.cell.x+.5)*T,stages.cell.y*T);
  box(c,-16,-8,32,8,steel,2,ink);
  box(c,-12,-10,24,4,ink,2);
  if (step!=='return' && k17!=='sisu') {
    place(c,0,-11+Math.sin(t*3)); battery(c); c.restore();
  }
  c.restore();

  place(c,m.x,m.y,0,1,1);
  if (k17==='left' || !k17) glow(c,0,-24,33,'#fb9349',.3);
  drawMechanic(c,t,m);
  if (k17==='sisu' && w.boss?.engaged && w.boss.hp && !m.rescued) {
    glow(c,0,-14,19,glowBlue,.49);
  }
  c.restore();
}

export function carried(c,w) {
  if (w.progress.step!=='return') return;
  const p=w.players[w.carrier];
  const x=p.dead ? w.spawn.x : center(p)-p.facing*22;
  place(c,x,(p.dead ? w.spawn.y : feet(p))-25+Math.sin(w.fxTime*6)*2,.2);
  battery(c);
  c.restore();
}

export function props(c,w) {
  const {step,anchor}=w.progress, t=w.fxTime, rect=w.camera.worldRect();
  for (const g of w.gates) if (g.x*T>rect.x0-55 && g.x*T<rect.x1+55) gate(c,g,t);
  if (w.spar) return;
  if (w.training) {
    const {home,y}=w.training;
    for (let i=-5;i<=4;i++) {
      const x=home+i*T;
      line(c,'#a7d1c29e',1,x,y+2,x,y+6);
      if (i%2===0) line(c,glowBlue,1.25,x-4,y+3,x+4,y+3);
    }
    return;
  }
  const devices = w.zone ? ['clock',anchor==='archive' ? 'route' : 'beacon','radio'] : ['bridge','lock','box'];
  for (const name of devices) {
    const {x,y}=stages[name], on=later(step,name);
    if (x*T<rect.x0-121 || x*T>rect.x1+121) continue;
    place(c,(x+.5)*T,y*T);
    if (name==='clock') clock(c,t,on,w.previous==='clock' ? w.t-w.changed : 3);
    else {
      if (name==='box') {
        const lift=Math.max(0,(w.launch?.time ?? 0)-.3);
        const saved=w.launch?.choice==='civil' ? lift : 0;
        const data=w.launch?.choice==='archive' ? lift : 0;
        box(c,-87,-6,50,7,dark,2,ink);
        line(c,brass,2,-84,-13,-78,-6,-47,-6,-41,-13);
        place(c,-62-48*saved*saved,-93*saved*saved,-.22-Math.min(1,saved)*.3);
        if (saved) {
          beam(c,0,-9,20,42+Math.sin(t*29)*10,glowBlue,.91);
          glow(c,0,0,24,glowBlue,.57);
        }
        box(c,-21,-69,42,69,'#bb7848',20,ink,2);
        box(c,-16,-57,32,41,steel,14,ink);
        box(c,-12,-53,24,33,'#459998',10,ink);
        line(c,glowBlue,1.5,-6,-37,6,-37); line(c,glowBlue,1.5,0,-43,0,-31);
        glow(c,0,-37,32,glowBlue,.4);
        c.restore();
        if (data) {
          const f=Math.min(1,data*2.2);
          place(c,0,-46-f*46,t);
          for (let i=0;i<3;i++) ring(c,0,0,f*27,f*10,glowBlue,1.3,i*pi/3);
          glow(c,0,0,28,glowBlue,.78);
          c.restore();
          line(c,glowBlue,1.3,0,-23,0,-46-f*46);
        }
      }
      terminal(c,name,on || !!w.launch,t);
    }
    c.restore();
  }
  if (w.zone) workshop(c,w);
}
