import {T} from '../game/tiles.js';
import { center,feet,clamp,health } from './combat.js';
import { ink,steel,brass,glowBlue,shape,line,disc,box,glow,ring,place,ease } from './paint.js';

// Tres drones del servicio de evacuación descansan en las pasarelas altas.
// Tras repararlos recorren el puerto hasta la cápsula. El reloj conserva
// sus luces de servicio al otro lado del salto de tiempo.
const roosts=[[32.6,7],[60,5],[85.3,6]];
const gold='#ffd688';
export const capacity = save => health+(save.rescued===7 ? 1 : 0);

export function rescueDrones(save) {
  return roosts.map(([x,y],i) => {
    const home=x*T, base=y*T;
    const dest=(119+i*1.16)*T;
    const fixed=!!(save.rescued & (1<<i));
    return {id:i,home,base,dest,fixed,x:fixed ? dest : home,y:fixed ? 7*T : base-14,flight:fixed ? 1 : 0};
  });
}

export function nearbyDrone(w,p) {
  if (w.room || w.zone || !p.onGround || p.dead) return;
  return w.drones.find(d => !d.fixed && Math.abs(center(p)-d.home)<T*1.1 && Math.abs(feet(p)-d.base)<6);
}

export function repair(w,d) {
  d.fixed=true;
  w.progress={...w.progress,rescued:(w.progress.rescued || 0) | (1<<d.id)};
  w.dirty=true;
  for (const p of w.players) {
    p.capacity=capacity(w.progress);
    if (!p.dead) p.hp=Math.min(p.capacity,p.hp+(p.capacity>health ? 2 : 1));
  }
  w.effect('ring',d.x,d.y,glowBlue,1,.54);
  w.sound('drone',d.x,d.id);
}

export function fly(w,dt) {
  for (const d of w.drones) {
    if (!d.fixed) continue;
    const len=d.dest-d.home;
    d.flight=clamp(d.flight+dt/(1.7+len/316),0,1);
    const takeoff=ease(Math.min(1,d.flight*9));
    const land=ease(Math.max(0,d.flight*5-4));
    d.x=d.home+len*d.flight*takeoff;
    const altitude=(d.base-14)*(1-takeoff)+(4.08*T+14*d.id)*takeoff;
    d.y=altitude+(7.7*T-altitude)*land+Math.sin(w.t*3+d.id)*5*takeoff;
  }
}

function bird(c,t,d) {
  const m=d.fixed ? Math.sin(t*24+d.id) : Math.cos(t*1.8)*.07;
  const color=d.fixed ? glowBlue : gold;
  place(c,d.x,d.y,d.fixed ? .1*Math.sin(t*2+d.id) : -.3);
  for (const s of [-1,1]) {
    place(c,s*7,-2,s*(d.fixed ? m*.45-.28 : .46),s,1);
    shape(c,'M-3 0Q5 -8 16 -3Q12 4 1 4Z',d.fixed ? '#a9ccb4' : brass,ink);
    line(c,ink,.89,3,2,11,-2);
    disc(c,0,0,2.5,steel,ink);
    c.restore();
  }
  box(c,-10,-10,20,20,'#eed8ab',8,ink,1.3);
  box(c,-7,-6,16,10,ink,4);
  const blink=(t+.37*d.id)%4>3.83;
  for (const x of [-2,4]) box(c,x-1,blink ? 0 : -4,2.6,blink ? 1 : 6,color,1);
  line(c,ink,1.6,-3,-10,-6,-15);
  disc(c,-6,-15,2,color,ink);
  if (d.fixed) {
    line(c,glowBlue,1.5,-4,9,-2,13,2,13,4,9);
    glow(c,0,12,13,glowBlue,.61);
  }
  c.restore();
}

export function drawDrones(c,w) {
  const t=w.fxTime, {x0,x1}=w.camera.worldRect();
  for (const d of w.drones) {
    if (w.zone) {
      if (!d.fixed || x0>11*T) continue;
      place(c,(7.5+d.id)*T,10*T-10);
      box(c,-11,-8,22,17,steel,5,ink);
      box(c,-7,-5,14,8,ink,3);
      for (const x of [-3,3]) disc(c,x,-1,1.5,glowBlue);
      glow(c,0,0,10,glowBlue,.34);
      c.restore();
      continue;
    }
    if (d.home>x0-30 && d.home<x1+30) {
      place(c,d.home,d.base);
      box(c,-15,-6,30,6,steel,2,ink);
      line(c,d.fixed ? glowBlue : gold,1.8,-9,-4,9,-4);
      if (!d.fixed) {
        const f=(t*.6+d.id*.2)%1;
        c.globalAlpha=.88-f*.8;
        glow(c,0,-16,31,gold,.54);
        ring(c,0,-16,14+f*9,14+f*9,gold,1.2);
      }
      c.restore();
    }
    if (d.x>x0-26 && d.x<x1+26) bird(c,t,d);
  }
}
