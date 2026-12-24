import { ink, glowBlue, shape, line, disc, ring, box, glow, place, ease, arc } from './paint.js';
import { drawBlow, drawBolt, drawTechEffect, casting } from './technique-art.js';
import { phaseTime, barrel, danger, lockTime, move, span, reach, open, range, flankZone } from './stances.js';
import { center, feet, attackColors } from './combat.js';
import { rescueTime } from './aid.js';
import { coilZones } from './coils.js';
import { lungeZone } from './boss-patterns.js';
import { runway } from './boss-effects.js';

const hot='#ff6049', warm='#ffaf62', white='#fff4c2';
function marker(c,x,y,f) {
  place(c,x,y-(1-f)*6);
  const r=7+7*(1-f);
  ring(c,0,0,r,r,ink,2.6,0,-Math.PI*.5,Math.PI*(2*f-.5));
  ring(c,0,0,r,r,f>.76 ? white : hot,1.6,0,-Math.PI*.5,Math.PI*(2*f-.5));
  disc(c,0,0,2.5,f>.8 ? white : hot,ink);
  c.restore();
}

// La línea fina es la trayectoria fijada. Solo el interior incandescente
// de la franja gruesa está activo. El color nunca es la única señal.
function warning(c,x,y,x2,y2,span,f,live) {
  c.save();
  if (live) {
    line(c,'#ff4d3655',span*2,x,y,x2,y2);
    line(c,hot,span,x,y,x2,y2);
    line(c,white,span*.36,x,y,x2,y2);
  } else {
    line(c,'#ff8c5936',span,x,y,x2,y2);
    c.globalAlpha*=.48+f*.5;
    c.setLineDash(f<.55 ? [5,6] : []);
    line(c,f>.83 ? white : hot,f>.78 ? 2 : 1.3,x,y,x2,y2);
  }
  c.restore();
}

function trace(c,e,f) {
  const {x,y,ux,uy}=barrel(e);
  const fixed=f>=lockTime;
  const d=Math.max(12,(e.targetX-x)*ux+(e.targetY-y)*uy);
  const length=range-24;
  c.save();
  c.setLineDash(fixed ? [] : [6,6]);
  line(c,fixed ? '#ff614850' : '#ffae5d28',fixed ? 5 : 2,x,y,x+ux*length,y+uy*length);
  line(c,fixed ? f>.86 ? white : hot : warm,fixed ? 1.6 : 1,x,y,x+ux*length,y+uy*length);
  c.restore();
  if (!fixed) return;
  place(c,x+ux*d,y+uy*d,Math.atan2(uy,ux));
  for (const s of [-1,1]) {
    const v=(1-f)*10;
    line(c,white,1.2,-4,s*(12+v),0,s*(8+v),4,s*(12+v));
  }
  c.restore();
}

function lane(c,e,f) {
  const spec=move(e), claw=e.kind==='watch';
  const dist=Math.abs(span(e,spec.travel))+spec.reach;
  place(c,e.x,e.y,0,e.dir,1);
  warning(c,3,-4,dist,-4,7,f,false);
  if (claw) {
    c.globalAlpha*=.35+f*.55;
    // La punta de la curva llega al límite real, incluso en un borde.
    ring(c,dist-39,-6,39,spec.height-10,warm,1.6,0,-1.6,0);
    if (e.retort) ring(c,dist-40,-7,33,21,hot,1.4,0,-1.38,-.08);
  } else {
    for (let i=0;i<(e.retort ? 2 : 3);i++) {
      const x=dist-10-i*11;
      line(c,white,1.4,x,-15,x+5,-11,x,-7);
    }
  }
  c.restore();
}

function sweep(c,e,f) {
  const r=reach(e), claw=e.kind==='watch';
  place(c,e.x,e.y-e.lift,0,e.dir,1);
  if (claw) {
    const end=-.58+f*1.19;
    const start=end-1.11;
    ring(c,0,-17,r,28,'#ff523494',9,0,start,end);
    ring(c,0,-17,r,28,hot,5,0,start,end);
    ring(c,0,-17,r,28,white,2.2,0,start+.23,end);
    if (e.retort) ring(c,0,-17,r-6,21,warm,1.7,0,start,end-.27);
  } else {
    line(c,'#ffbc7566',2.7,9,-13,-54,-13);
    line(c,warm,1.6,0,-28,-38,-28);
    if (e.retort) {
      line(c,'#ff553f80',7,r-2,-40,r+2,-25,r-1,-8);
      line(c,white,2,r,-40,r+4,-25,r,-8);
    }
  }
  c.restore();
}

function crossfire(c,e,f,live) {
  for (const side of [-1,1]) {
    const {inner,outer,height}=flankZone(e,side);
    place(c,e.x,e.y,0,side,1);
    if (!live) {
      warning(c,4,-4,outer,-4,9,f,false);
      const tip=outer-9;
      for (const d of [0,10]) line(c,warm,1.6,tip-d-4,-16,tip-d,-12,tip-d-4,-8);
      line(c,f>.8 ? white : warm,1.3,outer-7,-height,outer,-height,outer,-3);
      glow(c,outer*f,-5,14,warm,.64);
    } else if (e.kind==='watch') {
      const start=-1.75+f*.62;
      for (let i=0;i<2;i++) {
        const r=outer-i*12, h=height-i*8;
        ring(c,0,-1,r,h,hot+'75',10,0,start,0);
        ring(c,0,-1,r,h,hot,5,0,start,0);
        ring(c,0,-1,r,h,white,2.2,0,start+.16,0);
      }
      warning(c,5,-4,outer,-4,5,1,true);
    } else if (e.kind==='gun') {
      box(c,0,-height,outer,height,'#fc733d30');
      for (const y of [-10,10]) {
        place(c,0,y-height*.5);
        arc(c,outer,e.elapsed+side*y,10);
        c.restore();
      }
      ring(c,outer,-height*.5,5,height*.5,white,1.5);
    } else {
      glow(c,outer-14,-9,33,hot,.8);
      for (let i=0;i<3;i++) {
        const x=outer-i*11, h=height-i*7;
        line(c,hot,6,x-9,-4,x-3,-h,x,-3);
        line(c,white,2,x-9,-4,x-3,-h,x,-3);
      }
      warning(c,inner,-3,outer,-3,6,1,true);
    }
    c.restore();
  }
}

export function drawDanger(c,w) {
  for (const e of w.enemies) {
    if (!e.sentry || !e.hp) continue;
    const f=phaseTime(e), live=e.state==='live';
    if (e.state==='dodge') {
      place(c,e.x,e.y-(e.lift || 0),0,e.dir,1);
      c.globalAlpha*=Math.sin(Math.PI*f);
      for (let i=0;i<3;i++) {
        const y=-9-i*11;
        line(c,i===1 ? white : warm,1.56,10,y,32+i*7*f,y+3*(1-f));
      }
      c.restore();
    } else if (danger(e)) {
      if (e.ram) runway(c,e,lungeZone(e));
      else if (e.flank) crossfire(c,e,f,live);
      else if (e.kind==='gun') {
        if (!live || e.retort && e.burst===1) trace(c,e,live ? 1 : f);
      } else if (live) sweep(c,e,f);
      else lane(c,e,f);
    }
  }
}

// El aviso queda por delante de las dos siluetas a distancia de contacto.
// Un doble diente distingue una réplica del ataque normal.
export function drawSignals(c,w) {
  for (const e of w.enemies) {
    if (!e.sentry || !e.hp || !w.active(e)) continue;
    const f=phaseTime(e);
    const x=e.x, y=e.y-e.h-(e.lift || 0);
    if (e.state==='aim') {
      const dy=e.hp<e.max ? 29 : 24;
      place(c,x-e.dir*4,y-dy);
      marker(c,0,0,f);
      if (e.retort) {
        for (const s of [-1,1]) {
          place(c,s*(10+7*(1-f)+(e.flank ? 7*f : 0)),-(1-f)*6,0,e.flank ? -s : s,1);
          line(c,ink,4,5,-4,1,0,5,4);
          line(c,white,2,5,-4,1,0,5,4);
          c.restore();
        }
      }
      c.restore();
    } else if (open(e)) {
      const half=13*(1-f);
      line(c,ink,2.7,x-half,y-6,x+half,y-6);
      line(c,glowBlue,1.45,x-half,y-6,x+half,y-6);
    }
    if (e.block>0) {
      place(c,x,e.y-e.h*.5-(e.lift || 0),0,e.blockSide || e.dir,1);
      c.globalAlpha*=e.block/.19;
      const r=(e.kind==='shield' ? 42 : 32)+4*(1-e.block/.19);
      line(c,warm,4,r-7,-19,r,-13,r,13,r-7,19);
      line(c,white,1.78,r-7,-19,r,-13,r,13,r-7,19);
      c.restore();
    }
  }
}

function drawCoil(c,v,t) {
  const live=v.state==='live', aim=v.state==='aim', off=v.state==='off';
  const f=Math.min(1,v.elapsed/v.duration);
  const light=live ? white : aim ? warm : off ? '#445b60' : glowBlue;
  const charge=live ? 1 : aim ? ease(f) : 0;
  place(c,v.x,v.y);
  // Aisladores de cerámica y cobre. Las bobinas apagadas quedan en su sitio.
  box(c,-17,-5,34,8,ink,3,'#a26942',1);
  for (const side of [-1,1]) {
    place(c,side*10,-3,0,side,1);
    const h=5+6*charge;
    box(c,-3,-h,6,h,'#894432',1,ink);
    for (let i=0;i<3;i++) box(c,-5,-h+i*h/3,10,2,i===0 ? '#ffcc88' : '#b27750',1,ink,.8);
    disc(c,0,-h-2,2.7,light,ink);
    if (v.wave) line(c,light,1.5,8,-6,12,-3,8,0);
    c.restore();
  }
  disc(c,0,-4,4,light,ink,1.6);
  if (!off) glow(c,0,-6,16+charge*19,aim || live ? hot : light,.22+.42*charge);
  if (aim || live) {
    for (const {left,right,height} of coilZones(v)) {
      const width=right-left, x=(left+right)*.5;
      if (aim) {
        box(c,left,-height,width,height,'#ff78342e',3);
        c.save();
        c.setLineDash(f<.75 ? [5,5] : []);
        line(c,f>.85 ? white : warm,1.5,left,-3,left,-height,right,-height,right,-3);
        c.restore();
        if (v.wave) {
          const k=Math.sign(x);
          warning(c,0,-4,k>0 ? right : left,-4,7,f,false);
          for (const i of [0,1]) {
            const tip=k*(25+i*12+35*f);
            line(c,white,1.6,tip,-20,tip+k*6,-15,tip,-10);
          }
        } else line(c,white,1.6,left+3,-height*f,right-3,-height*f);
      } else {
        box(c,left,-height,width,height,'#ff653763',4);
        place(c,x,-1,-Math.PI/2);
        arc(c,height,t+x,Math.min(12,width*.49));
        c.restore();
        if (v.wave) {
          glow(c,x,-9,25,warm,.76);
          line(c,white,2,left,-3,right,-3);
        } else {
          ring(c,0,-height,14,4,white,1.2);
          for (let i=0;i<3;i++) {
            const h=((i*.33+t*4)%1)*height;
            ring(c,0,-h,13,3,'#ffe4beaa',1.3);
          }
        }
      }
    }
    if (aim) marker(c,0,v.wave ? -39 : -89,f);
  }
  c.restore();
}

export function drawVents(c,w) {
  for (const v of w.coils) drawCoil(c,v,w.t);
  for (const v of w.vents) {
    const left=v.off ? Infinity : v.period-v.clock;
    const live=left<.68;
    place(c,v.x,v.y);
    box(c,-14,-4,28,6,ink,2);
    for (let i=-2;i<=2;i++) box(c,i*5-1,-4,2,4,v.off ? '#50726c' : left<1.34 ? warm : '#ac825a');
    if (left<1.34) {
      const h=live ? 65 : 12;
      for (let i=0;i<14;i++) {
        const f=(w.t*1.85+i*.41)%1;
        c.globalAlpha=(1-f)*(live ? .69 : .3);
        disc(c,Math.sin(i*18+f*3)*(6+6*f),-f*h-3,2+f*6,live ? '#ffe2b3' : '#dbfcff');
      }
      c.globalAlpha=1;
      if (live) {
        glow(c,0,-19,37,hot,.56);
        for (let i=-1;i<=1;i++) line(c,'#ffdfa888',3,i*5,0,i*7,-37-Math.cos(i+w.t*27)*11);
        line(c,'#ffefd68f',1,-9,-62,9,-62);
      } else marker(c,0,-23,1-(left-.68)/.66);
    }
    c.restore();
  }
}

// El enlace se dibuja sobre los operativos. Al interrumpirse, el aro vuelve
// a quedar vacío y el pulso del núcleo sigue visible sobre el chasis.
export function drawAid(c,p,t) {
  const {helper,elapsed}=p.aid, f=elapsed/rescueTime;
  const x=center(p), y=feet(p)-18;
  const color=helper ? glowBlue : warm;
  const pulse=.5+.5*Math.sin(5*t);
  glow(c,x,y,27,color,.3+.3*pulse);
  if (helper) {
    const hx=center(helper)+helper.facing*13, hy=feet(helper)-helper.h*.52;
    line(c,ink,4,hx,hy,x,y);
    line(c,glowBlue,1.7,hx,hy,x,y);
    for (let i=0;i<3;i++) {
      const k=(t*1.6+i/3)%1;
      disc(c,hx+(x-hx)*k,hy+(y-hy)*k,1.8,white);
    }
  }
  place(c,x,y-23);
  disc(c,0,0,9,ink,color,1.2);
  if (helper) ring(c,0,0,11,11,glowBlue,2.6,0,-Math.PI/2,Math.PI*(2*f-.5));
  else ring(c,0,0,10+3*pulse,10+3*pulse,'#ffbd724e',1.8);
  line(c,color,2.6,-4,0,4,0);
  line(c,color,2.6,0,-4,0,4);
  c.restore();
}

export function drawFighterAura(c,p,t) {
  const color=attackColors[p.index];
  if (p.dead) return;
  const x=center(p), y=feet(p)-p.h*.54;
  place(c,x,y,0,p.facing,1);
  casting(c,p,t);
  if (p.parry>0 || p.riposte>0) {
    const r=p.parry>0 ? 34 : 39;
    glow(c,15,0,30,glowBlue,.3);
    ring(c,0,0,r,r,glowBlue,3.6,0,-1.08,1.08);
    ring(c,0,0,r+2,r+2,'#fff',1.3,0,-.85,.85);
    for (let i=-1;i<=1;i++) disc(c,r+1-Math.abs(i)*4,16*i,1.5,white);
  }
  if (p.attack?.dive) {
    const d=Math.min(1,p.attack.t/p.attack.start);
    place(c,0,p.h*.52+22*d);
    if (p.index===0) {
      shape(c,'M-27 -25L0 -10L27 -25L18 -7L0 3L-18 -7Z','#f77331aa',color,1.9);
      line(c,'#fff',1.3,-16,-11,0,-2,16,-11);
    } else if (p.index===1) {
      shape(c,'M-13 -42L0 -16L13 -42L7 -7L0 3L-7 -7Z',color,'#fff',1);
    } else if (p.index===2) {
      ring(c,0,-10,17,8,color,2.12);
      for (let i=-1;i<=1;i++) line(c,color,2.7,12*i,-20,12*i,-2);
    } else {
      ring(c,0,-18,23,9,color,1.78,t*4);
      ring(c,0,-18,23,9,'#fff',1.3,-t*4);
      glow(c,0,-16,20,color,.75);
    }
    c.restore();
  }
  if (p.stun>0) glow(c,0,0,33,hot,.5);
  if (p.invuln>0 && p.invuln<1.01) {
    for (let i=0;i<5;i++) {
      const a=t*4+1.257*i;
      ring(c,0,2,19,26,'#fffadca6',.9,0,a,a+.72);
    }
  }
  c.restore();
}

export function drawTrails(c,p) {
  for (const q of p.trail) {
    place(c,q.x,q.y,0,q.dir,1);
    c.globalAlpha*=q.life*.86;
    shape(c,'M0 0L-9 -4L-2 -18L-3 -31L9 -42L23 -41L17 -27L7 -24L11 -8L1 -18Z',attackColors[p.index],null);
    c.restore();
  }
}

export function drawEffects(c,w) {
  for (const s of w.shots) drawBolt(c,s);
  for (const q of w.effects) {
    const f=1-q.life/q.duration, v=ease(f);
    if (q.kind==='swing') {
      place(c,q.x,q.y);
      drawBlow(c,q,f); c.restore(); continue;
    }
    place(c,q.x,q.y,0,q.dir,1);
    c.globalAlpha*=1-f;
    if (drawTechEffect(c,q,f)) { c.restore(); continue; }
    if (q.kind==='hit' || q.kind==='parry' || q.kind==='block') {
      const r=q.kind==='parry' ? 1.25 : 1;
      glow(c,0,0,25*r,q.color,.76);
      c.scale((1+.4*v)*r,(1+.4*v)*r);
      if (q.kind==='parry') {
        ring(c,0,0,12+v*14,12+v*14,q.color,1.6);
        for (let j=-2;j<=2;j++) {
          place(c,0,0,j*.68);
          line(c,q.color,1.8,8+v*25,0,48+v*34-Math.abs(j)*7,0);
          c.restore();
        }
      }
      c.rotate(.37+v*.3);
      shape(c,'M-27 0L-4 -3L-10 -12L-2 -5L0 -20L3 -3L14 -9L6 -1L23 0L2 4L0 17L-3 3Z','#fffbe6',q.color);
    } else if (q.kind==='skid') {
      for (let i=0;i<6;i++) {
        const x=4+(11+i*6)*v, y=-2-Math.sin(f*Math.PI)*((i*7)%11);
        line(c,i%2 ? q.color : white,1.45,x,y,x+7+i,y-1);
      }
      ring(c,0,-1,13+v*24,3.5,'#ffe6afaa',1.16);
    } else if (q.kind==='land') {
      for (let i=-1;i<=1;i+=2) for (let k=0;k<4;k++) {
        const x=i*(6+f*24+k*3), y=-1-Math.sin(f*3.14)*k*2;
        line(c,'#d2ece496',1.6,x,y,x+i*6,y-1);
      }
    } else if (q.kind==='revive') {
      for (let i=0;i<5;i++) line(c,glowBlue,2,i*7-14,-2,i*7-14,-53-v*41+Math.sin(i*23)*15);
      ring(c,0,-v*43,24,5,glowBlue,1.4);
    } else {
      ring(c,0,0,7+v*25,q.kind==='puff' ? 7+v*25 : 7,q.color,2.2);
    }
    c.restore();
  }
  c.save();
  for (const p of w.particles) {
    c.globalAlpha=Math.min(1,p.life*6);
    line(c,p.color,1.4,p.x,p.y,p.x+p.vx*.039,p.y+p.vy*.039);
  }
  c.restore();
}
