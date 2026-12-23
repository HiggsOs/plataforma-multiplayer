import { ink, brass, box, line, disc, ring, glow, shape, place, mix } from './paint.js';
import { arenas, curve, progressOf, floorY, unit } from './boss-patterns.js';

export const tau=2*Math.PI;
export const ivory='#fff2c9', amber='#ffad56', lilac='#c9baff', flame='#ff7140';

export function arcLight(c,x,y,xx,yy,color,t,spread=5) {
  c.beginPath(); c.moveTo(x,y);
  const a=Math.atan2(yy-y,xx-x);
  for (let k=1;k<9;k++) {
    const offset=spread*Math.sin(k*123+Math.floor(t*17)+x)*Math.cos(k*751-y);
    c.lineTo(mix(x,xx,k/9)-offset*Math.sin(a),mix(y,yy,k/9)+offset*Math.cos(a));
  }
  c.lineTo(xx,yy);
  c.lineWidth=3.7; c.strokeStyle=color+'4f'; c.stroke();
  c.lineWidth=.94; c.strokeStyle=color; c.stroke();
}

// El mismo emblema de cinco marcas se repite en el ojo y en el regulador.
export function dial(c,r,t,color,n=5) {
  for (let i=0;i<n;i++) {
    place(c,0,0,t+i*tau/n);
    ring(c,0,0,r,r,color,1,0,.088,tau/n-.088);
    line(c,color,.84,r-5,0,r+5,0);
    disc(c,r,0,2.2,ink,color,.82);
    for (let k=1;k<7;k++) {
      c.rotate(tau/(n*7));
      line(c,color,.62,r+2,0,r+(k%2 ? 4 : 6),0);
    }
    c.restore();
  }
}

export function burstRing(c,x,y,f,r,color) {
  if (f<=0 || f>=1) return;
  const radius=r*(1-(1-f)**2);
  place(c,x,y);
  c.globalAlpha*=(1-f)**1.4;
  ring(c,0,0,radius,radius,color,1+5*(1-f));
  ring(c,0,0,radius*.79,radius*.79,ivory,.85);
  for (let i=0;i<26;i++) {
    const a=tau*i/26;
    place(c,0,0,a);
    const s=.82+.31*Math.sin(i*8941);
    line(c,color,i%3 ? 1 : 2,radius*s,0,radius*(s+.12),0);
    c.restore();
  }
  c.restore();
}

export function duelBackdrop(c,w) {
  const b=w.duel;
  if (!b?.engaged) return;
  const t=w.fxTime, f=progressOf(b), r=w.camera.worldRect();
  const ghost=b.kind==='witness', room=arenas[b.kind];
  const load=b.state==='aim' ? f : 0;
  const dark=ghost ? '#100d29' : '#081322';
  const weight=b.state==='wake' ? curve(f,0,.68) : b.state==='down' ? 1-curve(f,.36,1) : 1;
  const color=ghost ? lilac : b.phase===3 ? '#ff7132' : '#ffc66e';
  c.save();
  c.globalAlpha=weight*(.32+.08*b.phase+load*.14);
  box(c,r.x0,r.y0,r.x1-r.x0,r.y1-r.y0,dark);
  c.globalAlpha=weight;
  const cx=room.center, cy=floorY-167;
  if (ghost) {
    glow(c,cx,cy,253,'#7151c4',.48);
    // El tirón invierte la deriva de las partículas del muelle.
    const gather=load && b.move==='pull' ? load : 0;
    for (let i=0;i<46;i++) {
      const a=t*(.14+i%3*.03)+i*2.4;
      const radius=(108+(i*59)%253)*(1-.53*gather);
      const x=cx+Math.cos(a)*radius,y=cy+Math.sin(a)*radius*.49;
      place(c,x,y,-a*3);
      c.globalAlpha*=.32+.15*Math.sin(a*3);
      const d=2+i%5;
      shape(c,'M-3 0L1 -5L4 -3L2 4Z',i%4===0 ? '#817eb1' : '#130c2e',null);
      line(c,lilac,.7,-2,-1,0,-d*.63);
      c.restore();
    }
  } else {
    glow(c,cx,cy,275,color,.12+load*.08);
    // Las aspas se aceleran cuando el regulador pierde una cubierta.
    const spin=t*.097+b.phase*.63;
    c.globalAlpha=weight*.24;
    place(c,cx,cy+81,spin);
    ring(c,0,0,173,173,ink,13);
    ring(c,0,0,178,178,brass,1.26);
    ring(c,0,0,151,151,ink,2.2);
    for (let i=0;i<16;i++) {
      c.rotate(tau/16);
      shape(c,'M-13 -154Q11 -143 20 -85L7 -62Q8 -123 -26 -148Z',ink,null);
      box(c,-4,-178,8,8,i%4 ? brass : color,1);
    }
    c.restore();
  }
  // Umbral de entrada permeable para compañeros que llegan tarde.
  c.globalAlpha=weight*.7;
  const x=room.left;
  for (let i=0;i<6;i++) {
    const k=(i/6+t*.36)%1, y=floorY-k*189;
    line(c,color,1.4,x,y,x,y+9);
    if (i%2) line(c,color,1,x-3,y+3,x+2,y+6,x-3,y+9);
  }
  glow(c,x,floorY,24,color,.32);
  c.restore();
}

export function duelLens(c,view,w) {
  const b=w.duel;
  if (!b?.engaged) return;
  const f=progressOf(b);
  const change=b.state==='wake' || b.state==='turn' || b.state==='down';
  const u=change ? Math.sin(f*Math.PI) : 0;
  const r=view.h*.16, x=view.w*.5, y=view.h*.48;
  const grad=c.createRadialGradient(x,y,r,x,y,Math.hypot(view.w,view.h)*.54);
  grad.addColorStop(0,'#050c1700');
  grad.addColorStop(.56,'#050b1900');
  grad.addColorStop(1,b.kind==='witness' ? '#0b052df0':'#1c091dd8');
  c.save();
  c.globalAlpha=unit((b.state==='down' ? 1-f : b.age)*.57+u*.4);
  box(c,0,0,view.w,view.h,grad);
  if (change && !w.camera.quiet) {
    const v=Math.min(19,view.h*.037)*u;
    c.globalAlpha=.9;
    box(c,0,0,view.w,v,'#050f18');
    box(c,0,view.h-v,view.w,v,'#050f18');
  }
  c.restore();
}
