import { T } from '../game/tiles.js';
import { drawAndroid,drawMechanic } from './android.js';
import { heights } from './motion.js';
import { memoryItem } from './memories.js';
import { dial, burstRing } from './arena.js';
import { plants } from './deck.js';
import { has } from './districts.js';
import { mirrorStep, path, waypoints, guardian } from './explore.js';
import { danger } from './stances.js';
import { ink, steel, brass, glowBlue, shape, line, disc, ring, box, glow, cable, beam, place, ease } from './paint.js';

const black='#04111c', bone='#fcf3cd', aqua=glowBlue, gold='#ffcb75', rust='#a34734', lilac='#cdb2ff';
const tau=Math.PI*2;
const age=(w,id)=>w.t-(w.local.activated[id] ?? -100);
const unit=v=>Math.min(1,Math.max(0,v));

// Insignias estampadas en las puertas y en la carta del puerto.
export function insignia(c,id,color) {
  switch (id) {
    case 'market':
      shape(c,'M-4 -6H4L6 0L3 6H-3L-6 0Z',null,color,1.4);
      for (const x of [-2,2]) line(c,color,1,x,-5,x,5);
      line(c,color,1.4,0,6,0,8); break;
    case 'pumps':
      shape(c,'M0 -8Q-11 6 0 7Q11 6 0 -8Z',null,color,1.6);
      line(c,color,1.2,2,1,1,3); break;
    case 'hold':
      line(c,color,1.4,-6,-4,0,-7,6,-4,6,4,0,7,-6,4,-6,-4,0,0,6,-4);
      line(c,color,1.4,0,0,0,7); break;
    case 'light':
      line(c,color,1.4,-4,7,-2,-2,2,-2,4,7);
      for (const s of [-1,1]) line(c,color,1.5,s*4,-5,s*8,-7);
      disc(c,0,-5,1.6,color); break;
    case 'garden':
      shape(c,'M-4 6Q-10 -4 6 -7Q8 6 -4 6Z',null,color,1.5);
      line(c,color,1.2,-6,8,2,-3); break;
    case 'rail':
      box(c,-5,-7,10,11,black,2,color,1.3);
      for (const s of [-1,1]) {
        line(c,color,1.4,s*3,4,s*6,7);
        disc(c,s*2,1,1,color);
      }
      line(c,color,2,-2,-4,2,-4); break;
    case 'archive':
      for (let k=0;k<3;k++) ring(c,0,0,3+k*2,3+k*2,color,1.2,0,k,k+4.78);
      disc(c,0,0,1,color); break;
    case 'tower':
      for (const s of [-1,1]) {
        place(c,0,0,0,s,1);
        for (const r of [4,7]) ring(c,0,-2,r,r,color,1.2,0,-.82,.82);
        c.restore();
      }
      disc(c,0,-2,1.8,color);
      line(c,color,1.4,0,-2,0,7); break;
    case 'lookout':
      ring(c,0,0,5,5,color,1.4,0,Math.PI,tau);
      line(c,color,1,-7,0,7,0); line(c,color,1.3,-4,3,4,3); break;
    default:
      line(c,color,1.6,0,-4,0,7,-6,1); line(c,color,1.6,0,7,6,1);
      ring(c,0,-5,2,2,color,1.5);
  }
}

function entrance(c,w,d,lit) {
  const t=w.fxTime, {open,target}=d;
  const color=open ? lit ? aqua : gold : '#cc7350';
  const g=c.createLinearGradient(0,-72,0,-3);
  g.addColorStop(0,black); g.addColorStop(.55,open ? '#0d303b' : '#20303e');
  g.addColorStop(1,open ? lit ? '#347c77' : '#675544' : '#18212b');
  // Las puertas del puente son esclusas suspendidas bajo la nave.
  if (!w.room && !w.zone && d.x<27) {
    for (const x of [-21,21]) {
      line(c,ink,1.8,x,-540,x,-53);
      line(c,steel,1,x-2,-540,x-2,-53);
      box(c,x-4,-113,8,27,ink,2,steel);
    }
    box(c,-36,-1,72,8,steel,1,ink);
  }
  glow(c,0,-45,61,black,.78);
  shape(c,'M-29 1V-50L-20 -69H20L29 -50V1Z',steel,black,2);
  shape(c,'M-21 0V-47L-14 -61H14L21 -47V0Z',g,black,2);
  for (const s of [-1,1]) {
    place(c,0,0,0,s,1);
    line(c,'#63868b',1,26,-3,26,-49,19,-63);
    line(c,brass,2.3,24,-20,24,-47,18,-59);
    box(c,21,-14,11,14,ink,1,black);
    disc(c,26,-8,1.5,color);
    for (let i=0;i<3;i++) line(c,ink,1,23,-30-i*4,26,-32-i*4);
    if (open) line(c,color,1.5,16,-7,16,-18);
    else {
      box(c,.5,-46,19,45,'#29434c',1,black);
      line(c,ink,3,4,-38,17,-22);
      line(c,brass,2,4,-14,17,-14);
    }
    c.restore();
  }
  if (open) {
    beam(c,0,-54,24,62,color,.35);
    line(c,color,1.45,-20,-1,20,-1);
    for (let i=0;i<5;i++) {
      const f=(t*.52+i*.21)%1;
      disc(c,Math.sin(i*45)*12,-f*46,1.05,color);
    }
  } else {
    box(c,-10,-34,20,17,ink,2,brass);
    ring(c,0,-29,3,5,color,1.2,0,Math.PI,tau);
    box(c,-5,-30,10,7,color,1);
  }
  disc(c,0,-67,14,ink,black,2);
  ring(c,0,-67,11.6,11.6,color,1.33);
  place(c,0,-67);
  insignia(c,target.room,color);
  c.restore();
  glow(c,0,-67,22,color,.2);
}

function standard(c,on,h=29) {
  const color=on ? aqua : gold;
  box(c,-9,-h,18,h,steel,3,black,1.6);
  box(c,-14,-6,28,6,ink,1,black);
  line(c,brass,1.4,-9,-8,9,-8);
  line(c,color,1.2,0,-14,0,-h+4);
  box(c,-16,-h-6,32,8,ink,2,black);
  line(c,color,1.5,-10,-h-4,10,-h-4);
}

function motor(c,w,d,on) {
  const {id}=d, t=w.fxTime;
  const color=on ? aqua : gold;
  if (id==='drain' || id==='roots') {
    line(c,black,15,0,-30,0,4);
    line(c,'#495f64',9,0,-30,0,2);
    for (const s of [-1,1]) {
      box(c,s*23-7,-41,14,39,steel,3,ink,2);
      line(c,color,2,s*23,-37,s*23,-15);
    }
    place(c,0,-31,ease(unit(age(w,id)*.97))*5);
    disc(c,0,0,19,ink,black,3);
    ring(c,0,0,16,16,on ? '#38756d' : '#c96442',4);
    for (let i=0;i<5;i++) {
      line(c,color,1.5,0,0,15,0);
      disc(c,16,0,2.4,brass,black);
      c.rotate(tau/5);
    }
    disc(c,0,0,6,steel,color,1.6);
    c.restore();
    if (id==='roots') for (const s of [-1,1]) {
      const y=-39*(1-ease(unit(age(w,id))));
      if (!on || age(w,id)<1) cable(c,s*21,0,-s*17,y,0,'#528058',4);
      place(c,17*s,0);
      plants(c,s+45,t,true,.7);
      c.restore();
    }
  } else {
    standard(c,on,24);
    place(c,0,-25,on ? .66 : -.67);
    line(c,black,7,0,0,0,-24);
    line(c,brass,3,0,0,0,-24);
    box(c,-6,-30,12,9,color,3,black,2);
    c.restore();
    disc(c,0,-24,8,steel,ink,2);
    disc(c,0,-24,3,color);
    if (id==='power') {
      for (let j=0;j<4;j++) {
        const x=38+13*j;
        box(c,x-4,-43,9,40,ink,3,black);
        box(c,x-3,-39,7,30,on ? '#287572' : steel,3);
        if (on) box(c,x-1,-22+Math.sin(t*3+j)*7,3,10,aqua,1);
      }
    }
  }
  glow(c,0,-29,32,color,.24);
}

function cast(c,x,y,x1,y1,t,color) {
  line(c,color+'21',10,x,y,x1,y1);
  line(c,color+'66',3,x,y,x1,y1);
  line(c,color,1,x,y,x1,y1);
  for (let j=0;j<5;j++) {
    const u=(t*.51+j*.2)%1;
    glow(c,x+(x1-x)*u,y+(y1-y)*u,9,color,.53);
  }
}

function optics(c,w) {
  const t=w.fxTime;
  const ready=has(w.progress,'focus');
  const cx=30*T, cy=3*T-43;
  for (const s of [-1,1]) {
    const id=s<0 ? 'west' : 'east';
    const x=cx+s*10*T,y=12*T-35;
    const step=mirrorStep(w,id), lit=step===2;
    const color=lit ? aqua : gold;
    cast(c,x+s*201,y,x,y,t,color);
    if (lit) cast(c,x,y,cx,cy,t,color);
    else {
      const ang=[0,-.37,0,-1.5][step];
      cast(c,x,y,x-s*134*Math.cos(ang),y+134*Math.sin(ang),t,color);
    }
    place(c,x,y);
    disc(c,0,0,19,ink,steel,2);
    ring(c,0,0,17,17,color,1.4);
    for (let j=0;j<4;j++) {
      const a=j*Math.PI/2-.72;
      disc(c,Math.cos(a)*20,Math.sin(a)*20,2,j<=step ? bone : steel,ink);
    }
    c.rotate(s*(.392*step-.42*(1-ease(unit(age(w,id)*4)))));
    box(c,-3,-19,7,38,'#7d9da6',2,black);
    line(c,bone,1.5,2,-17,2,16);
    disc(c,0,0,4,brass,ink);
    c.restore();
  }
  place(c,cx,cy);
  line(c,ink,10,0,10,0,43);
  glow(c,0,0,84,ready ? aqua : gold,.41);
  if (ready) {
    for (const side of [-1,1]) {
      const dx=side*(240+70*Math.sin(t*1.45));
      const g=c.createLinearGradient(0,0,300,0);
      g.addColorStop(0,'#ffefacb8'); g.addColorStop(1,'#ffd07900');
      place(c,0,0,.08*Math.sin(t),dx/300,1);
      shape(c,'M0 -4L300 -42V42L0 4Z',g,null);
      c.restore();
    }
  }
  disc(c,0,0,35,ink,steel,2);
  dial(c,30,t*.16,ready ? aqua : gold);
  disc(c,0,0,19,'#204654',brass,2);
  for (const s of [-1,1]) {
    const lit=has(w.progress,s<0 ? 'west' : 'east');
    ring(c,0,0,22,22,lit ? aqua : '#6d7270',2,s*Math.PI/2,-1.4,1.4);
  }
  for (let i=0;i<3;i++) ring(c,0,0,7,17,bone,1,t*.37+i*Math.PI/3);
  disc(c,0,0,ready ? 9 : 4,ready ? bone : gold);
  c.restore();
}

function receptor(c,w,d,on) {
  const t=w.fxTime;
  const color=on ? aqua : d.id==='print' ? lilac : gold;
  standard(c,on,22);
  place(c,0,-43);
  if (d.id==='manifest') {
    shape(c,'M-31 -18H31L27 15H-27Z',steel,black,2);
    box(c,-24,-14,48,24,ink,2);
    c.font='bold 12px monospace';
    c.textAlign='center';
    c.fillStyle=color;
    c.fillText('PA–04',0,1);
    for (let i=0;i<5;i++) line(c,i===4 ? gold : aqua,2,-18+i*8,6,-15+i*8,6);
    line(c,aqua,.75,-23,-12+(t*.52%1)*20,23,-12+(t*.52%1)*20);
    glow(c,0,0,43,color,.25);
  } else if (d.id==='scope' || d.id==='twin') {
    place(c,0,4,-.39+Math.sin(t*.54)*.04);
    box(c,-23,-6,39,12,brass,2,ink,2);
    box(c,-6,-9,29,18,steel,2,ink,2);
    box(c,17,-11,10,22,brass,2,ink,2);
    line(c,color,2,28,-7,28,7);
    line(c,ink,6,-23,-2,-23,4);
    glow(c,31,0,18,color,.44);
    if (d.id==='twin' && age(w,d.id)<9) {
      for (let i=0;i<2;i++) {
        const x=i*38,y=-69;
        disc(c,x,y,5,bone);
        glow(c,x,y,25,gold,.55+.42*Math.cos(t*4-i));
        cast(c,x,y,x+22,y-69,t,gold);
      }
    }
    disc(c,0,9,6,ink,gold,1);
    c.restore();
  } else {
    const radar=d.id==='sonar' || d.id==='whale';
    disc(c,0,0,18,black,steel,3);
    dial(c,19,t*.17,color);
    if (radar) {
      for (const r of [5,10,14]) ring(c,0,0,r,r,'#63dbb8',.68);
      line(c,color,1.6,0,0,14*Math.cos(t*1.87),14*Math.sin(t*1.87));
      disc(c,5,-3,1.3,bone);
      if (age(w,d.id)<7) burstRing(c,0,0,(t*.65)%1,97,color);
    } else {
      for (let i=0;i<5;i++) {
        const h=7+Math.sin(t*4+i)*4;
        line(c,i===4 ? gold : color,1.8,i*5-10,-h,i*5-10,h);
      }
      if (has(w.progress,'paired')) {
        glow(c,0,-40,51,lilac,.32);
        for (let i=0;i<5;i++) {
          place(c,i*19-38,-46+Math.sin(i+t)*2);
          const tint=i<4 ? lilac : gold;
          ring(c,0,0,7,10,tint,.9);
          line(c,tint,1,-3,-1,-3,2); line(c,tint,1,2,-1,2,2);
          c.restore();
        }
      }
    }
  }
  c.restore();
}

function plate(c,w,d) {
  const t=w.fxTime, echo=w.local.echo;
  const paired=has(w.progress,'paired'), image=echo?.id===d.id;
  const color=image || paired ? aqua : lilac;
  box(c,-29,-7,58,8,steel,2,black);
  line(c,color,1.7,-23,-6,23,-6);
  for (const x of [-24,24]) {
    box(c,x-4,-24,8,24,ink,2,black);
    line(c,color,1.7,x,-23,x,-16);
  }
  glow(c,0,-25,45,color,.29);
  if (image) {
    c.save();
    c.globalAlpha=.65;
    drawAndroid(c,0,-5,heights[echo.index],echo.index,echo.motion,t,{facing:echo.dir});
    for (let i=0;i<11;i++) {
      const y=-(i*5+(t*18)%5)-4;
      line(c,aqua,.71,-16,y,16,y);
    }
    c.restore();
  } else {
    ring(c,0,-8,23,5,color,1.2);
    if (!paired) for (let i=0;i<2;i++) {
      const y=-13-(t*9+i*12)%24;
      line(c,lilac,1.4,-5,y,0,y+4,5,y);
    }
  }
}

function transmitter(c,w,d) {
  const on=has(w.progress,d.id), star=d.id.startsWith('star');
  const active=path(w.progress).includes(d.id);
  const color=!active ? '#637e82' : on ? aqua : gold, t=w.fxTime;
  box(c,-28,-5,56,6,ink,2,black);
  line(c,color,2,-23,-5,23,-5);
  if (active && !on) ring(c,0,-6,28+Math.sin(t*4)*3,6,color,1.1);
  place(c,0,-31+Math.sin(t*3+d.x)*3);
  if (star) {
    shape(c,'M0 -17L4 -4L12 0L4 4L0 17L-4 4L-12 0L-4 -4Z',color,ink);
    ring(c,0,0,14,8,color,1.1,t*.7);
  } else {
    cable(c,-1,31,10,5,-7,ink,1.7);
    shape(c,'M-10 10L-6 -9H6L10 10Z',active ? rust : steel,black,2);
    line(c,bone,3,-6,1,6,1);
    disc(c,0,-10,4,color,ink);
    if (active) ring(c,0,-9,12,12,color,1.2,0,-2.6,-.54);
  }
  if (active) glow(c,0,0,34,color,on ? .55 : .27);
  c.restore();
}

function breaker(c,w,d,on) {
  const f=on ? ease(Math.min(1,age(w,d.id)*3)) : 0;
  const color=on ? aqua : gold;
  box(c,-16,-8,32,10,steel,3,ink,2);
  box(c,-10,-42,20,36,brass,3,ink,2);
  box(c,-13,-45,26,26,black,5,ink,1.7);
  shape(c,'M1 -42L-7 -30H-1L-4 -22L7 -35H1L5 -42Z',color,null);
  for (const side of [-1,1]) {
    box(c,side*11-2,-36,4,12,color,2);
    disc(c,side*8,-13,1.5,bone);
  }
  place(c,0,-13,-1.08+2.16*f);
  line(c,ink,7,0,0,0,-22);
  line(c,bone,3.3,0,0,0,-22);
  box(c,-6,-27,12,8,on ? aqua : rust,3,ink,1.8);
  c.restore();
  disc(c,0,-13,5,brass,ink,2);
  glow(c,0,-33,24,color,on ? .17 : .28+.12*Math.sin(4*w.fxTime));
}

function interlock(c,w,d,e) {
  const dx=e.x-d.x*T;
  const t=w.fxTime, pulse=(t*1.6)%1;
  line(c,black,4,0,-5,dx,-5);
  line(c,rust,2,0,-5,dx,-5);
  disc(c,dx*(1-pulse),-5,2,gold);
  if (danger(e) && Math.abs(dx)<46) return;
  place(c,0,-66);
  disc(c,0,0,13,ink,'#ffa865',1.6);
  ring(c,0,-2,4,5,bone,1.7,0,Math.PI,tau);
  box(c,-6,-2,12,9,'#ff9954',2);
  line(c,ink,2,0,1,0,4);
  c.restore();
}

export function instruments(c,w) {
  if (w.training || w.spar) return;
  const {x0,x1}=w.camera.worldRect(), goals=waypoints(w);
  if (w.room==='light') optics(c,w);
  for (const d of w.exits) {
    if (d.x*T<x0-90 || d.x*T>x1+90) continue;
    place(c,d.x*T,d.y*T); entrance(c,w,d,goals.includes(d.id)); c.restore();
  }
  for (const d of w.devices) {
    if (d.x*T<x0-157 || d.x*T>x1+300) continue;
    const on=has(w.progress,d.id);
    place(c,d.x*T,d.y*T);
    switch (d.id) {
      case 'crane': case 'power': case 'roots': case 'drain': motor(c,w,d,on); break;
      case 'lightFuse': case 'towerFuse': breaker(c,w,d,on); break;
      case 'scope': case 'sonar': case 'manifest': case 'print': case 'twin': case 'whale':
        receptor(c,w,d,on || path(w.progress)[2]===d.id && has(w.progress,'signal')); break;
      case 'padL': case 'padR': plate(c,w,d); break;
      case 'starA': case 'starB': case 'buoyA': case 'buoyB': transmitter(c,w,d); break;
      case 'east': case 'west': case 'lens': break; // Óptica común
      default: memoryItem(c,w,d,age(w,d.id));
    }
    const e=guardian(w,d);
    if (e) interlock(c,w,d,e);
    c.restore();
  }
  if (w.room && w.progress.k17==='sisu') {
    place(c,w.mechanic.x,w.mechanic.y); drawMechanic(c,w.fxTime,w.mechanic); c.restore();
  }
}
