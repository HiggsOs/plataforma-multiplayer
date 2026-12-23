import { T } from '../game/tiles.js';
import { bridge, isWalkway, docks } from './route.js';
import { ink, steel, brass, glowBlue, shape, line, disc, ring, box, glow, cable, beam, place } from './paint.js';

const black='#05131d', dark='#102532', olive='#30564d', edge='#64928c', honey='#ffc67c';
const pi=Math.PI;

// Tiras de tela con la misma ráfaga que mueve la hierba y las cadenas.
export function pennant(c,t,length,color) {
  const wave=u => Math.sin(t*4.3-u*5.4)*u*4+Math.cos(t*2.5-u)*u*2;
  c.fillStyle=color;
  c.beginPath(); c.moveTo(0,0);
  for (let i=1;i<=9;i++) c.lineTo(-length*i/9,i*.92+wave(i/9));
  c.lineTo(-length*.82,14+wave(.85)); c.lineTo(-length,17+wave(1));
  for (let i=8;i>=0;i--) c.lineTo(-length*i/9,12+i*.51+wave(i/9));
  c.closePath(); c.fill();
  line(c,'#e6a96e',1,-4,1,-4,12);
  line(c,'#e6a96e',.7,-8,2,-8,13);
}

function lantern(c,t,side=1) {
  place(c,0,0,0,side,1);
  line(c,black,4,0,0,0,-104,4,-111,18,-111,24,-106);
  line(c,edge,.7,1,-5,1,-102,5,-109,18,-109);
  line(c,black,2,0,-82,17,-109);
  box(c,-6,-25,12,25,dark,2,black);
  box(c,-7,-23,14,4,brass,1,black);
  box(c,-4,-92,8,6,brass,1,ink);
  disc(c,1,-112,4.4,brass,ink);
  place(c,23,-107,.065+.08*Math.sin(t*1.55));
  line(c,ink,1,0,0,0,10);
  shape(c,'M-10 15L-5 9H5L10 15L7 33L2 38H-2L-7 33Z',ink,black);
  box(c,-6,16,12,16,honey,3);
  box(c,-3,16,5,16,'#fff8c5',1);
  line(c,ink,1.4,-3,16,-3,32);
  line(c,brass,1,-8,14,8,14);
  glow(c,0,24,32,honey,.42+Math.sin(t*3)*.05);
  glow(c,0,24,12,'#fff3bc',.66);
  beam(c,0,34,37,79,honey,.18);
  c.restore();
  place(c,0,-85); pennant(c,t,37,'#a24c38'); c.restore();
  c.restore();
}

export function plants(c,seed,t,green,s=1) {
  const wind=.2*Math.sin(t*2.4+seed);
  place(c,0,0,0,s,s);
  for (let i=0;i<14;i++) {
    const a=seed*10.17+i*3.76;
    const x=Math.cos(a)*19, y=Math.sin(a)*1.1;
    const r=(green ? 1.24 : .82)*(.34+.63*(.5+.5*Math.sin(a*31)));
    place(c,x,y,.91*Math.cos(a*5)-.18+wind,r,r);
    shape(c,'M0 0 Q-5 -12 -1 -21L2 -29Q4 -13 0 0Z',i%4===0 ? olive : i%3 ? dark : black,null);
    if (green && i%3===0) {
      line(c,edge,.8,0,-4,0,-22);
      disc(c,0,-26,1.9,honey);
    }
    c.restore();
  }
  c.restore();
}

function weeds(c,t,length) {
  for (let i=0;i<6;i++) {
    const l=length*(.55+.35*Math.cos(i*23));
    const x=(i-3)*5, sway=Math.sin(t*2.1+i)*3;
    cable(c,x,0,x+sway,l,4,i%2 ? olive : dark,1.8);
    for (let j=0;j<l;j+=7) line(c,j%2 ? olive : dark,3,x+j/l*sway,j,x+(j%2 ? -4 : 4),j+5);
  }
}

function pile(c,height,t,wet) {
  box(c,-14,0,28,height,black);
  box(c,-10,0,5,height,dark);
  box(c,7,0,2,height,'#1e3540');
  shape(c,'M-64 -1H64L24 31L16 51H-16L-24 31Z',dark,black,2.4);
  shape(c,'M-47 2H47L13 22L10 43H-10L-13 22Z',black,null);
  line(c,'#30444b',1.3,-60,1,-23,31,-15,48);
  box(c,-20,25,40,15,black,4);
  disc(c,0,20,10,steel,black,2);
  disc(c,0,20,6,ink,'#8e714f');
  disc(c,0,20,2,brass);
  if (wet) weeds(c,t,83);
}

export function railing(c,len,t) {
  const n=Math.max(1,Math.ceil(len/49));
  for (let i=0;i<=n;i++) {
    const x=len*i/n;
    box(c,x-1,-26,2,26,ink);
    box(c,x-2,-26,4,3,steel);
    if (i<n) {
      cable(c,x,-21,x+len/n,-21,8+Math.sin(t)*1.5,ink,1.2);
      cable(c,x,-16,x+len/n,-16,10,ink,.65);
    }
  }
}

export function catwalk(c,len,green,t) {
  shape(c,'M0 0L15 14H23L29 1Z',ink);
  line(c,black,4,6,4,20,14,len-20,14,len-6,4);
  box(c,0,1,len,7,dark,2,black);
  box(c,0,0,len,2,green ? '#a5d8bc' : '#cea781');
  for (const x of [5,len-5]) {
    disc(c,x,4,2.5,brass,ink);
    line(c,glowBlue,1,x-3,0,x+3,0);
  }
  for (let i=9;i<len-11;i+=13) line(c,steel,2,i,6,i+7,11);
  cable(c,20,11,len-22,11,17+Math.sin(t)*3,black,1.3);
  if (green) {
    place(c,len*.8,8); weeds(c,t,32); c.restore();
    place(c,17,0); plants(c,len,t,true,.54); c.restore();
  }
}

export function wharf(c,len,t,green,seed) {
  const n=Math.max(1,Math.round(len/155));
  if (len>120) {
    const spacing=(len-98)/n;
    for (let j=0;j<n;j++) {
      const x=49+spacing*j;
      cable(c,x,17,x+spacing,17,68+15*Math.sin(j+seed),black,3);
      cable(c,x,21,x+spacing,21,85+18*Math.sin(t*.52+seed),ink,1.3);
    }
    for (let j=0;j<=n;j++) {
      place(c,49+spacing*j,15);
      pile(c,560,t,green && j%2===0);
      c.restore();
    }
  }
  box(c,1,0,len-2,20,black,2,black);
  box(c,5,20,len-10,5,dark,2,black);
  box(c,1,1,len-2,11,steel,2);
  box(c,1,1,len-2,4,'#516661');
  line(c,green ? '#93bea2' : '#dfb98b',1.6,1,0,len-1,0);
  // Los bordes transitables conservan una línea clara continua.
  for (let x=6;x<len-18;x+=38+Math.abs(Math.sin(x*93))*35) {
    const s=Math.min(len-x-5,16+Math.abs(Math.sin(x))*18);
    line(c,'#abc5b557',1,x,3,x+s,3);
    line(c,'#061422a6',1,x,5,x+2,11);
    box(c,x+6,8,s*.65,2,ink,1);
    line(c,steel,.8,x+10,16,x+s,16);
  }
  for (let x=23;x<len-25;x+=88) {
    box(c,x,12,16,8,ink,1.5,black);
    line(c,brass,1.3,x+2,12,x+14,12);
    for (const dx of [4,12]) disc(c,x+dx,16,1,'#6e766d');
  }
  for (const side of [-1,1]) {
    place(c,side<0 ? len : 0,0,0,side,1);
    shape(c,'M0 0H18L12 13L4 17H0Z','#946441',black);
    line(c,honey,1.6,1,0,17,0);
    line(c,ink,1.6,10,1,6,10);
    disc(c,4,5,1.3,ink);
    c.restore();
  }
}

function phaseBridge(c,w) {
  const [x,y,n]=bridge;
  const time=w.t-w.changed, t=w.fxTime;
  const active=w.progress.step!=='bridge';
  place(c,x*T,y*T);
  for (let i=0;i<2;i++) {
    place(c,i*n*T,0,0,i ? 1 : -1,1);
    box(c,0,-15,9,29,steel,3,ink);
    box(c,2,-11,4,15,active ? glowBlue : brass,1);
    disc(c,4,8,3,black);
    c.restore();
  }
  if (active) {
    const width=n*T;
    const k=w.previous==='bridge' ? Math.min(1,time*2.15) : 1;
    box(c,0,0,width,5,'#87e4dd62');
    line(c,glowBlue,1.75,0,0,width,0);
    for (let i=0;i<n;i++) {
      const u=Math.max(0,Math.min(1,(k*n-i)*1.1));
      if (!u) continue;
      place(c,(i+.5)*T,0,0,1,u);
      shape(c,'M-16 1H16L9 11L0 15L-9 11Z','#0b3545dc','#70fff0b0',.8);
      line(c,'#51b3b599',1,-14,5,14,5);
      c.restore();
    }
    glow(c,Math.min(k,1)*width,4,26,glowBlue,.5);
    const r=1-(t*.43%1);
    line(c,'#e5fff9',2,(1-r)*width,0,(1-r)*width+15,0);
  }
  c.restore();
}

const stations = [
  [[1.5,1],[15.6,-1],[30.4,1],[43,-1],[55.4,1],[73.7,1],[92.4,-1],[119,1]],
  [[1,1],[14.6,1],[39.4,-1],[55.5,1],[71.4,-1],[97,-1],[101.6,1]],
];

export function deck(c,w) {
  const t=w.fxTime, green=!!w.zone, r=w.camera.worldRect();
  for (const segment of w.segments) {
    const [x,y,n]=segment;
    if (segment===bridge || (x+n)*T<r.x0-80 || x*T>r.x1+80) continue;
    const len=n*T;
    place(c,x*T,y*T);
    if (isWalkway(segment)) catwalk(c,len,green,t);
    else {
      if (len>240) {
        place(c,27,0);
        railing(c,Math.min(143,len*.34),t);
        c.restore();
        if (n>=14) { place(c,len-135,0); railing(c,106,t); c.restore(); }
      }
      wharf(c,len,t,green,x);
      for (const px of [21,len-13,len*.37]) {
        place(c,px,0); plants(c,px+x,t,green,px===len*.37 ? .67 : 1); c.restore();
      }
    }
    c.restore();
  }
  for (const [x,side] of stations[w.zone]) {
    if (x*T<r.x0-75 || x*T>r.x1+75) continue;
    const [,y]=docks[w.zone].find(([a,,n]) => a<=x && a+n>x);
    place(c,x*T,y*T);
    lantern(c,t+x,side);
    c.restore();
  }
  if (!green && r.x0<31*T && r.x1>15*T) phaseBridge(c,w);
}

export function foreground(c,w) {
  const cam=w.camera, rect=cam.worldRect(), t=w.fxTime;
  // Cadenas y ramajes en primer término solo encuadran los extremos. No
  // cruzan el plano de los personajes ni ocultan las líneas de tiro.
  const edgeY=rect.y1;
  const left=rect.x0+cam.x*.16;
  const top=rect.y0;
  place(c,-cam.x*.16,0);
  c.globalAlpha=.95;
  for (let i=Math.floor(left/183);i<=(rect.x1+cam.x*.16)/183+1;i++) {
    const x=i*183+24;
    place(c,x,edgeY+10,0,1,1);
    plants(c,i*93,t,w.zone,1.45);
    if (!(i%3)) {
      line(c,black,9,-41,10,-41,-30,-39,-33);
      cable(c,-41,-27,87,3,20,black,4);
      cable(c,-41,-21,-180,-5,23,black,3);
    }
    c.restore();
    if (i%3===0) {
      const y=top+4+12*Math.cos(i*3);
      cable(c,x-253,top-23,x+64,y-19,62,black,2.1);
      cable(c,x-266,top-29,x+65,y-19,54,black,1);
      if (w.zone) {
        place(c,x-53,top-4); weeds(c,t,58); c.restore();
      } else {
        place(c,x-62,y+7,.14*Math.sin(t+i));
        line(c,black,1,0,0,0,7);
        disc(c,0,9,3.3,brass,black);
        glow(c,0,9,12,honey,.68);
        c.restore();
      }
    }
  }
  c.restore();
}
