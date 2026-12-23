import { T } from '../game/tiles.js';
import { ink, brass, glowBlue, steel, shape, line, disc, ring, box, glow, cable, beam, place, ease } from './paint.js';
import { pennant, plants, railing, catwalk, wharf } from './deck.js';
import { districts, has } from './districts.js';
import { memoryBackdrop } from './memories.js';

const black='#04121d', gold='#ffd283', copper='#c06d42', mint='#9afbdd';
const tau=Math.PI*2;
const fract=n=>n-Math.floor(n);
const palettes={
  market:  ['#140f23','#683c36','#071d2d','#ffd893'],
  pumps:   ['#041420','#09505f','#020f19','#6aede0'],
  hold:    ['#080f19','#364351','#080f1b','#fda968'],
  light:   ['#100e24','#793b42','#181625','#fff2be'],
  garden:  ['#091c29','#19504c','#061d22','#b7f7ac'],
  rail:    ['#0e1722','#2b4350','#091423','#c8e5d0'],
  archive: ['#0e142c','#443d65','#120f21','#dabafa'],
  tower:   ['#081228','#274464','#071627','#99efff'],
  lookout: ['#0f2838','#91493f','#142938','#ffe69e'],
};

function lamp(c,t,size=1,lit=true) {
  place(c,0,0,Math.sin(t*1.35)*.06,size,size);
  line(c,ink,1.25,0,-5,0,5);
  shape(c,'M-6 0H6L11 7L9 23L4 28H-4L-9 23L-11 7Z',lit ? '#e28b44' : '#3e5355',black,1.6);
  if (lit) {
    box(c,-5,3,10,21,'#ffe6a1',4);
    line(c,'#fff9c5',3,-1,6,-1,20);
    glow(c,0,14,47,'#ff9946',.32);
  }
  for (const y of [2,8,21,26]) line(c,ink,1.2,y===2 || y===26 ? -7 : -10,y,y===2 || y===26 ? 7 : 10,y);
  line(c,black,2,0,28,-1,34);
  disc(c,-1,35,2,brass);
  if (lit) beam(c,0,24,32,92,gold,.13);
  c.restore();
}

function vine(c,t,length,seed) {
  for (let j=0;j<3;j++) {
    const dx=j*5-4, h=length*(.45+fract(seed*.14+j*.68)*.55);
    let xx=dx;
    for (let y=0;y<h;y+=8) {
      const x=dx+Math.sin(y*.08+j)*2+y*.12*Math.sin(t*1.6+j*.61);
      line(c,'#0a2426',1.7,xx,y,x,y+8);
      const dir=y%16 ? 1 : -1;
      place(c,x,y,dir*-.65,dir,1);
      shape(c,'M0 0Q8 3 3 13Q-1 9 0 0Z',j===0 ? '#3f7963' : '#133f3b',null);
      c.restore();
      xx=x;
    }
    if (j===1) {
      disc(c,xx,h,1.8,mint);
      glow(c,xx,h,9,'#9ff794',.31);
    }
  }
}

function wheel(c,t,r,color) {
  place(c,0,0,t);
  ring(c,0,0,r,r,color,10);
  ring(c,0,0,r-9,r-9,'#668589',1.3);
  for (let j=0;j<12;j++) {
    place(c,0,0,j*tau/12);
    if (j%2===0) {
      line(c,color,10,0,0,r-4,0);
      disc(c,r,0,3,'#56777c',ink);
    }
    box(c,r+2,-7,10,14,color);
    c.restore();
  }
  disc(c,0,0,r*.3,color,black,2);
  disc(c,0,0,r*.14,black,'#416671',2);
  c.restore();
}

// Los elementos del plano intermedio se mueven con otra profundidad.
// El agua y la luz siguen su propio tiempo aun al detenerse el transporte.
function background(c,w,r) {
  const {room,fxTime:t}=w;
  const [high,mid,low,light]=palettes[room];
  const g=c.createLinearGradient(0,r.y0,0,r.y1);
  g.addColorStop(0,high+'72'); g.addColorStop(.48,mid+'17'); g.addColorStop(1,low+'9c');
  box(c,r.x0-5,r.y0-5,r.x1-r.x0+10,r.y1-r.y0+10,g);
  const off=w.camera.x*.23, height=(w.camera.y-249)*.24;
  place(c,off,height);
  if (room==='market' || room==='garden') {
    const ruin=room==='garden';
    for (const [x,y,length] of [[56,161,290],[348,161,318],[1007,28,310],[1317,28,252]]) {
      cable(c,x,y,x+length,y,59,ink,1.8);
      cable(c,x,y,x+length,y,69,ink,.7);
      for (let i=1;i<6;i++) {
        const u=i/6;
        place(c,x+u*length,y+118*u*(1-u));
        if (ruin) vine(c,t,81+38*Math.sin(x+i),i);
        else if (i%2) lamp(c,t+x+i,.67);
        c.restore();
      }
    }
  } else if (room==='pumps') {
    for (let i=0;i<39;i++) {
      const u=fract(i*.617+t*.083),x=fract(i*.138)*1500+Math.cos(i*6+t*1.5)*7;
      ring(c,x,500-u*710,1+i%3,1.4+i%3,'#8cd7df80',.71);
    }
    for (const [x,y,r] of [[118,434,75],[653,385,56],[1090,281,88],[1350,269,57]]) {
      place(c,x,y);
      c.globalAlpha=.68;
      wheel(c,has(w.progress,'drain') ? 0 : t*.19,r,'#0b2b37');
      c.restore();
    }
  } else if (room==='archive') {
    for (let i=0;i<41;i++) {
      const u=fract(i*.618+t*(.032+i%5*.005));
      const x=fract(i*.41)*1670+Math.cos(i+t)*17;
      place(c,x,481-u*642,.27*Math.sin(t*2+i)-.3,.73,.52*Math.cos(t+i));
      c.globalAlpha=.69;
      box(c,-12,-5,24,10,'#cfbab4',1,ink,.69);
      for (let k=0;k<5;k++) box(c,k*4-10,-3,2,k%2 ? 4 : 6,steel);
      c.restore();
    }
  } else if (room==='rail') {
    for (const x of [128,1295]) {
      place(c,x,103);
      line(c,black,3,0,-620,0,-44);
      disc(c,0,0,48,ink,'#426371',4);
      disc(c,0,0,38,'#b99d76',black,3);
      for (let j=0;j<12;j++) {
        place(c,0,0,j*tau/12); line(c,ink,2,0,28,0,34); c.restore();
      }
      line(c,ink,3.5,-17,0,0,0,0,-27);
      place(c,0,0,t*.52);
      line(c,'#a44c39',1.3,0,6,0,-30); c.restore();
      c.restore();
    }
  } else if (room==='light') {
    for (const [x,y] of [[171,244],[1350,154]]) {
      place(c,x,y);
      shape(c,'M-30 511L-12 -47H12L35 511Z',ink,black);
      box(c,-14,-66,28,20,ink,3);
      for (const dx of [-1,0,1]) box(c,dx*7-2,-63,4,12,'#ffb869');
      box(c,-19,-48,38,4,black);
      line(c,ink,2,0,-66,0,-105);
      const f=Math.cos(t*.67+x*.01);
      place(c,0,-58,0,f,1);
      const g=c.createLinearGradient(0,0,440,0);
      g.addColorStop(0,'#ffca887a'); g.addColorStop(1,'#ffdb8d00');
      shape(c,'M0 -5L440 -26V37L0 6Z',g,null);
      c.restore(); c.restore();
    }
  }
  if (room==='hold' || room==='rail' || room==='archive') {
    for (let i=0;i<5;i++) {
      const x=i*376+123;
      line(c,ink,2,x,-612,x,-5);
      box(c,x-24,-7,48,8,ink,2);
      box(c,x-21,0,42,3,light);
      glow(c,x,0,58,light,.17);
      beam(c,x,0,100,273,light,.1);
    }
  }
  c.restore();
}

function bough(c,t,len) {
  line(c,ink,14,0,6,len*.25,8,len*.7,7,len,6);
  line(c,'#69533c',9,0,5,len*.27,6,len*.69,4,len,5);
  line(c,'#a8ebb5',2,0,0,len,0);
  for (let i=0;i<len-3;i+=11) {
    const a=Math.sin(i*.73),b=4+Math.cos(i)*3;
    place(c,i,3,a*.5);
    shape(c,'M-4 1Q-6 -6 6 -8Q8 0 -4 1Z',i%2 ? '#4c9771' : '#286253',null);
    line(c,'#a8ebb5',.7,-3,1,4,-6);
    c.restore();
    if (i%4===0) {
      place(c,i,b);
      vine(c,t,22+15*a,i);
      c.restore();
    }
  }
}

function bridgework(c,w,rect) {
  const {room}=w,t=w.fxTime;
  const ruin=room==='garden', market=room==='market', outdoor=['tower','light','lookout'].includes(room);
  const color=palettes[room][3];
  // Siempre hay un soporte para cada tramo: arbotante, tirantes, puente o
  // estructura de carga. El canto claro coincide con la colisión al píxel.
  for (const segment of w.segments) {
    if (districts[room].canopy?.includes(segment)) continue;
    const [x,y,n]=segment;
    if (y===15 || (x+n)*T<rect.x0-35 || x*T>rect.x1+35 || y*T<rect.y0-140) continue;
    const len=n*T;
    place(c,x*T,y*T);
    const side=(x+y)%2;
    if (!outdoor && (x%3===0 || room==='hold')) {
      for (const u of [13,len-13]) {
        line(c,'#07202b',2,u,0,u,-1050);
        line(c,'#46636a',.81,u+2,0,u+2,-1050);
        box(c,u-4,-17,8,19,ink,2,steel);
      }
    } else {
      place(c,side ? len-14 : 14,0,0,side ? -1 : 1,1);
      box(c,-4,5,8,820,'#0a202c');
      box(c,-2,5,2,820,'#273c44');
      line(c,ink,5,1,56,61,5);
      line(c,'#30404a',1,5,55,64,5);
      c.restore();
    }
    if ((x+y)%3!==1) {
      place(c,9,0);
      railing(c,len-18,t);
      c.restore();
    }
    if (ruin || market) {
      place(c,side ? len-18 : 18,0,0,side ? -1 : 1,1);
      if ((x+y)%3!==2) {
        line(c,black,3,0,0,0,-72,34,-72);
        line(c,ink,1.7,0,-43,24,-70);
        place(c,30,-72);
        lamp(c,t+x,.78,!ruin);
        c.restore();
        place(c,0,-59);
        if (ruin) vine(c,t,63,x);
        else pennant(c,t+x,29,'#994436');
        c.restore();
      }
      if (ruin) { place(c,3,8); vine(c,t,69,x); c.restore(); }
      c.restore();
    } else if (x%3===1) {
      place(c,len-17,0);
      box(c,-2,-34,4,34,ink,1);
      box(c,-3,-34,6,9,color,2,ink);
      glow(c,0,-31,15,color,.47);
      c.restore();
    }
    c.restore();
  }
  for (const segment of w.segments) {
    const [x,y,n]=segment;
    if ((x+n)*T<rect.x0-35 || x*T>rect.x1+35 || y*T<rect.y0-140 || y*T>rect.y1+60) continue;
    const len=n*T;
    place(c,x*T,y*T);
    if (districts[room].canopy?.includes(segment)) bough(c,t,len);
    else if (y===15) {
      place(c,22,0);
      railing(c,len-44,t);
      c.restore();
      wharf(c,len,t,ruin || room==='rail',x);
      for (let dx=24;dx<len-20;dx+=103) {
        place(c,dx,0); plants(c,dx+x,t,ruin,ruin ? 1.12 : .57); c.restore();
      }
    } else {
      catwalk(c,len,ruin,t);
      if (room==='archive' || room==='tower') line(c,color,.94,18,2,len-18,2);
      if (room==='rail' || room==='hold') {
        for (let k=7;k<=len-12;k+=14) line(c,brass,2,k,5,k+3,2);
      }
    }
    c.restore();
  }
}

function lake(c,w,rect) {
  const wet=w.room==='pumps', t=w.fxTime;
  const k=has(w.progress,'drain') ? ease(Math.min(1,(w.t-(w.local.activated.drain ?? -10))*.61)) : 0;
  const y=15*T+(wet ? 3+k*56 : 38), width=rect.x1-rect.x0;
  if (y>rect.y1) return;
  place(c,rect.x0,y);
  const g=c.createLinearGradient(0,0,0,75);
  g.addColorStop(0,'#388482cf'); g.addColorStop(.13,'#103a49eb'); g.addColorStop(1,'#06131f');
  box(c,-1,0,width+2,1000,g);
  for (let i=0;i<86;i++) {
    const x=fract(i*.723+Math.sin(i+t)*.011-rect.x0/945)*width, v=fract(i*.47);
    const h=Math.sin(i+t*2)*2+v*v*81;
    line(c,i%6 ? '#aeffee47' : '#ffe09683',1,x-13,h,x+18*v,h);
  }
  c.restore();
}

function carriage(c,w,car) {
  const {left,right,y,x}=car, active=has(w.progress,car.mark);
  const train=w.room==='rail';
  const color=active ? glowBlue : copper;
  line(c,ink,5,left+32,y-85,right+66,y-85);
  line(c,'#627678',1,left+32,y-87,right+66,y-87);
  for (const base of [left,right]) {
    place(c,base+48,y-85);
    for (const s of [-1,1]) line(c,black,2,0,0,s*33,-186);
    disc(c,0,0,10,steel,ink,2);
    disc(c,0,0,4,color);
    c.restore();
  }
  place(c,x+48,y);
  box(c,-21,-90,42,12,steel,3,black);
  for (const sign of [-1,1]) {
    line(c,black,2,sign*14,-78,sign*42,0);
    disc(c,sign*14,-85,5,ink,color);
  }
  if (train) {
    box(c,-46,-63,92,62,ink,11,'#6b8581',2);
    box(c,-42,-57,84,35,'#315866',8,steel,1.4);
    line(c,steel,5,0,-56,0,-20);
    line(c,brass,1.7,-46,-14,46,-14);
    for (const sign of [-1,1]) {
      line(c,'#669993a0',3,sign*25,-50,sign*14,-32);
      disc(c,sign*42,-10,3.3,gold);
    }
    line(c,color,2,-19,-60,19,-60);
  }
  box(c,-48,0,96,13,steel,4,black,2);
  line(c,color,2.2,-47,0,47,0);
  for (let i=-2;i<=2;i++) line(c,brass,3.5,i*18-4,9,i*18,5);
  if (active) glow(c,0,10,36,glowBlue,.2);
  c.restore();
}

export function interior(c,w) {
  const rect=w.camera.worldRect();
  background(c,w,rect);
  memoryBackdrop(c,w);
  bridgework(c,w,rect);
  for (const car of w.platforms) carriage(c,w,car);
  lake(c,w,rect);
}
