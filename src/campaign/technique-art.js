import { attackColors, clamp } from './techniques.js';
import { ink, line, disc, ring, shape, place, glow, box, mix, ease } from './paint.js';
import { arcLight, burstRing, tau, ivory } from './arena.js';

const [ember,sky,lime,violet]=attackColors;
const ice='#f6ffff', purple='#974bea';
const part=(x,a,b)=>ease(clamp((x-a)/(b-a),0,1));

// Cinta de espesor variable. La punta acelera durante el contacto y la
// cola se recoge durante la recuperación. La elipse sigue el plano del arma.
function ribbon(c,x,y,rx,ry,tilt,from,to,width,color,f) {
  const start=mix(from,to,part(f,.09,1));
  const end=mix(from,to,.36+.64*part(f,0,.53));
  place(c,x,y,tilt);
  c.globalAlpha*=1-f*f;
  c.beginPath();
  for (let i=0;i<=26;i++) {
    const a=mix(start,end,i/26);
    c.lineTo(rx*Math.cos(a),ry*Math.sin(a));
  }
  for (let i=26;i>=0;i--) {
    const a=mix(start,end,i/26), thick=width*Math.sin(i/26*3.14159)**.7;
    c.lineTo((rx-thick)*Math.cos(a),(ry-thick)*Math.sin(a));
  }
  c.closePath();
  c.fillStyle=color; c.fill();
  const lo=Math.min(start,end), hi=Math.max(start,end);
  ring(c,0,0,rx,ry,ice,1.27,0,lo,hi);
  ring(c,0,0,rx+4,ry+3,color,1.05,0,lo,hi);
  c.restore();
}

function facets(c,x,y,n,r,color,f) {
  place(c,x,y);
  for (let i=0;i<n;i++) {
    const angle=tau*i/n+.39;
    const dist=r*(.37+.63*f)*(.8+.19*Math.cos(411*i));
    place(c,dist*Math.cos(angle),dist*Math.sin(angle)*.74,angle+f*3);
    c.scale(1-f,1-f);
    shape(c,'M-5 0L0 -2L5 0L-1 1.6Z',i%3 ? color : ice,null);
    c.restore();
  }
  c.restore();
}

function wrenchGear(c,x,y,r,a,color) {
  place(c,x,y,a);
  ring(c,0,0,r,r,color,1.12);
  ring(c,0,0,r*.6,r*.6,ivory,.83);
  for (let i=0;i<8;i++) {
    c.rotate(tau/8);
    line(c,color,r*.4,r,0,r*1.22,0);
  }
  c.restore();
}

// El efecto toma el alcance de la misma acción que comprueba la colisión.
export function drawBlow(c,q,f) {
  const r=q.reach, front=1-(1-f)**3;
  const {combo,index}=q;
  c.save();
  c.scale(q.dir,1);
  if (index===0) {
    if (combo===0) {
      c.globalAlpha*=1-f;
      const tip=r*(.67+.33*front);
      glow(c,tip-12,-6,24,ember,.46);
      for (let i=-1;i<=1;i++) {
        const x=tip-Math.abs(i)*8;
        line(c,ember,2.4,14+21*f,-6+i*9,x,-6+i*5);
        line(c,ivory,1.3,22+18*f,-6+i*9,x,-6+i*5);
      }
      ring(c,tip-3,-6,5+5*f,8+14*f,ivory,1.43);
    } else if (combo===1) ribbon(c,8,1,r-9,34,-.16,1.04,-1.21,8,ember,f);
    else {
      ribbon(c,0,8,r-5,48,.21,-1.85,.38,12,'#ff9140',f);
      ribbon(c,4,4,r-18,39,.22,-1.79,.42,4,ivory,f);
      c.globalAlpha*=1-f;
      ring(c,r*.6,23,8+r*.5*front,1+7*front,ember,2.4);
      facets(c,r*.71,16,9,29,ember,f);
    }
  } else if (index===2) {
    if (combo===2) {
      ribbon(c,8,0,r-5,24,.17,-2.96,2.65,9,lime,f);
      ribbon(c,8,0,r-11,21,.17,-3.04,1.61,3,'#f7fab4',f);
      c.globalAlpha*=1-f;
      wrenchGear(c,55,5,10+7*f,f*3,lime);
      facets(c,42,2,11,44,lime,f);
    } else {
      const dir=combo ? -1 : 1;
      ribbon(c,4,-4,r-4,40,.14*dir,-1.16*dir,.82*dir,6,lime,f);
      c.globalAlpha*=1-f;
      for (let i=0;i<5;i++) {
        const a=dir*(-1+i*.33+front*.38);
        disc(c,(r+2)*Math.cos(a),39*Math.sin(a),i%2 ? 1.5 : 1,lime);
      }
    }
  } else {
    if (combo===0) {
      ribbon(c,0,-3,r-2,26,-.14,1.22,-1.05,5,violet,f);
      ribbon(c,0,-3,r-13,21,-.13,-.96,.9,2,ivory,f);
    } else if (combo===1) {
      ribbon(c,6,0,r-7,19,-.26,.95,-4.76,6,violet,f);
      ribbon(c,6,0,r-7,17,.26,3.14,8.84,4,'#bd91ff',f);
    } else {
      const x=mix(r,33,front);
      c.globalAlpha*=1-f;
      glow(c,x,0,31,violet,.5);
      for (let i=-1;i<=1;i+=2) {
        ribbon(c,x,0,16+8*f,38,i*.4,i*1.57,-i*1.57,6,violet,f);
        line(c,ice,1.1,x-8,0,x+14,0);
      }
      facets(c,x,0,12,34,violet,1-f);
    }
  }
  c.restore();
}

export function drawBolt(c,s) {
  const strong=s.kind==='pierce', aux=s.kind==='auxiliary';
  place(c,s.x,s.y,Math.atan2(s.vy,s.vx));
  glow(c,0,0,strong ? 27 : aux ? 13 : 20,s.color,.69);
  if (strong || s.kind==='pulse') {
    const d=strong ? 52 : 27;
    const ray=c.createLinearGradient(-d,0,0,0);
    ray.addColorStop(0,s.color+'00'); ray.addColorStop(1,s.color);
    line(c,ray,strong ? 9 : 5,-d,0,0,0);
    line(c,ice,strong ? 3 : 1.5,-d*.65,0,3,0);
    disc(c,0,0,strong ? 5.5 : 3.5,ice,s.color);
    if (strong) {
      for (const i of [-1,1]) line(c,s.color,1.3,-d*.9,i*6,-10,i*6,3,i*2);
      ring(c,-9,0,4,12,sky,1.6);
    }
  } else if (aux) {
    line(c,lime,4,-12,0,1,0);
    line(c,ice,1.32,-9,0,1,0);
  } else {
    shape(c,'M-25 0L-1 -5Q10 -3 5 3L0 5Z',s.color,ink,.8);
    line(c,'#fff7dd',2.7,-11,0,2,0);
  }
  c.restore();
}

// El centro oscuro se dibuja bajo los rivales. El anillo frontal queda
// abierto a la altura de la cabeza y de las señales de cada enemigo.
export function drawField(c,s) {
  const t=s.age, r=s.radius, k=.25+.75*part(t,0,.17);
  place(c,s.x,s.y,0,k,k);
  glow(c,0,0,r*1.24,purple,.64);
  disc(c,0,0,r*.87,'#27134878');
  ring(c,0,0,r,r,violet+'62',1.05);
  for (let i=0;i<3;i++) {
    const a=t*2.7+tau*i/3;
    ring(c,0,0,r,r,violet,1.5,0,a,a+1.19);
    ring(c,0,0,r-4,r-4,ivory,.7,0,a,a+.43);
    const x=Math.cos(a)*r, y=Math.sin(a)*r;
    place(c,x,y,a);
    shape(c,'M-5 0L1 -3L5 0L1 3Z',ice,violet,.7);
    c.restore();
  }
  for (let i=0;i<18;i++) {
    const f=(t*1.19+i*.618)%1;
    const angle=3.1*i+f*4.1;
    const d=(1-f)*r*.86+4;
    ring(c,0,0,d,d*.86,i%4 ? violet+'90' : ivory,1,-.31,angle,angle+f*.34+.08);
  }
  const hole=11+2*Math.sin(t*14);
  glow(c,0,0,hole*2.1,violet,.85);
  disc(c,0,0,hole,'#140d2b',violet,2);
  ring(c,0,0,r*.76,8,ivory,1,-.35,Math.PI,2*Math.PI);
  ring(c,0,0,r*.76,8,violet,2.1,-.35,0,Math.PI);
  c.restore();
}

export function drawTurret(c,s) {
  const f=s.returning ? 1-part(s.returning.t,0,.35) : part(s.age,0,s.unfold);
  const scale=.55+.45*f;
  place(c,s.x,s.y,0,s.dir*scale,scale);
  glow(c,-3,3,19,lime,.16+.11*Math.sin(s.age*6));
  // Pistón central, aletas articuladas y cinco testigos de carga.
  for (const side of [-1,1]) {
    place(c,side*3,3,side*(-f*.89),.9*side,.9);
    shape(c,'M-3 -3H3L4 9L1 14L-3 8Z','#96aa58',ink,1.5);
    line(c,ivory,.9,1,1,2,8);
    c.restore();
  }
  shape(c,'M-4 4L-1 9L2 4Z',lime,null);
  glow(c,-1,10,9,lime,.43);
  line(c,lime,1,-1,6,-1,11+Math.sin(s.age*24));
  place(c,0,0,s.angle*f);
  const recoil=s.recoil;
  place(c,2+5*f-recoil*3,0);
  box(c,-4,-3,14,6,ink,1);
  box(c,-3,-2,10,3,'#7e916c',1);
  box(c,5,-3,4,6,'#e9cb96',1,ink);
  line(c,lime,1.4,9,-2,9,2);
  if (recoil) glow(c,10,0,12,lime,.83*recoil);
  c.restore();
  line(c,ink,2,-7,-4,-12,-6-f*6);
  disc(c,-12,-6-f*6,1.6,lime,ink,.7);
  shape(c,'M-10 -3L-6 -8H3L8 -4L7 4L2 7H-7L-11 3Z','#55774e',ink,1.4);
  shape(c,'M-10 -3L-6 -8H3L7 -4L-3 -2Z','#f3d8aa',ink,.94);
  box(c,-6,-4,13,8,ink,3);
  disc(c,2,0,3.26,lime);
  disc(c,2,0,1.44,ice);
  c.restore();
  for (let i=0;i<5;i++) box(c,-7+i*2.6,5,1.8,2.6,i<s.ammo ? lime : ink);
  c.restore();
}

export function drawMark(c,e,t) {
  if (!e.hp || !e.mark) return;
  const y=e.y-e.h-(e.lift || 0)-18;
  place(c,e.x-(e.sentry ? 27*e.dir : 0),y,t*1.2);
  disc(c,0,0,7,ink+'cc');
  ring(c,0,0,7,7,lime,1.1,0,0,tau*e.mark/2);
  for (let i=0;i<4;i++) { c.rotate(tau/4); line(c,lime,1.7,5,0,9,0); }
  disc(c,0,0,2,lime);
  c.restore();
}

// Ya en el sistema local del jugador, mirando hacia la derecha.
export function casting(c,p,t) {
  const a=p.attack;
  if (!a || a.dive) return;
  const color=attackColors[p.index];
  if (!a.special) {
    if (a.combo!==2 || a.t>a.start) return;
    const f=part(a.t,0,a.start);
    glow(c,13,-4,17*f,color,.63);
    for (let i=0;i<5;i++) {
      const angle=i*tau/5+f;
      ring(c,13,-4,4+22*(1-f),4+18*(1-f),color,1.2,0,angle,angle+.4);
    }
    return;
  }
  const f=part(a.t,0,a.start), finish=part(a.t,a.end,a.duration);
  const drive=part(a.t,a.start*.62,a.start)*(1-finish);
  c.save();
  c.globalAlpha*=(1-finish)*f;
  if (p.index===0) {
    const x=18+21*drive, h=(a.linked ? 42 : 33)*(1-.28*finish);
    glow(c,x,0,h,ember,.46);
    place(c,x,0,-.12);
    c.scale(h/36,h/36);
    shape(c,'M-15 -33L-2 -38Q13 -12 8 11L-10 37L0 12L1 -8Z','#ffa63b66',ember,1.27);
    line(c,ice,1.62,0,-35,9,-11,9,10,-8,34);
    for (const i of [-1,1]) line(c,ember,1.2,-3,i*27,4,i*10,4,i*3);
    if (a.linked) {
      arcLight(c,-18,-27,12,-4,ivory,t,3.5);
      arcLight(c,9,7,-21,32,ivory,t,3.5);
    }
    c.restore();
    for (let i=0;i<5;i++) {
      const y=(i-2)*11, len=12+35*((t*9+i*.28)%1);
      line(c,ember,1.05,-10-len,y,-8,y);
    }
  } else if (p.index===1) {
    glow(c,-6,5,20,sky,.37);
    for (let i=0;i<4;i++) {
      const x=-12-4*i;
      line(c,sky,1.35,x,1+i*2,x-4-7*Math.abs(a.axis || 0),19+i*4);
    }
    if (a.linked) ring(c,0,0,31,24,sky,1.26,t*7,.8,3);
  } else if (p.index===2) {
    wrenchGear(c,-12,-8,7+6*(1-drive),drive*1.2,lime);
  } else {
    for (let i=0;i<2;i++) {
      const a=t*3.2+i*Math.PI;
      ring(c,0,-3,29,22,violet,1.62,.31,a,a+2.11);
      disc(c,Math.cos(a)*28,Math.sin(a)*24-4,2.11,ice);
    }
  }
  c.restore();
}

// Los destellos viven en el mundo una vez soltado el ataque.
export function drawTechEffect(c,q,f) {
  if (q.kind==='plunge') {
    const k=1-(1-f)**3;
    const r=q.radius*(q.index===3 ? 1-k*.91 : k);
    if (q.index===2) wrenchGear(c,0,0,7+15*k,k*3,lime);
    if (q.index===1) {
      for (const side of [-1,1]) line(c,sky,2,0,3,side*15,-17,side*22,-31-13*k);
    }
    if (q.index===3) facets(c,0,-8,14,q.radius,violet,1-f);
    if (q.index===0) {
      for (const s of [-1,1]) {
        line(c,ivory,2.4,0,0,s*r,0,s*r*.86,-16*f);
        facets(c,s*.79*r,0,7,23,ember,f);
      }
    }
    ring(c,0,1,r,4+k*9,q.color,2.2);
    ring(c,0,-2,r*.85,3+k*6,ice,1.2);
  } else if (q.kind==='lift') {
    const u=1-(1-f)**2;
    ring(c,0,-4,8+38*u,3+6*u,sky,1.76);
    for (const side of [-1,1]) {
      place(c,0,0,0,side,1);
      for (let i=0;i<3;i++) {
        place(c,u*(18+11*i),-u*(24-i*12),-.58-i*.24);
        c.scale(1-f,1.28-f);
        shape(c,'M-3 -15L2 -40L4 0L0 10Z',i%2 ? sky : ice,null);
        c.restore();
      }
      c.restore();
    }
  } else if (q.kind==='thrust') {
    const x=(1-(1-f)**3)*55;
    for (let k=0;k<2;k++) ring(c,x*.5-13*k,1,10+11*f,14+(q.linked ? 36 : 26)*f,k ? ember : ivory,k ? 1.1 : 2.3);
    for (let i=0;i<9;i++) {
      const y=(i-4)*8;
      line(c,i%3 ? ember : ivory,1+(i%3)*.37,-f*(24+8*i),y,7-f*12,y*.65);
    }
  } else if (q.kind==='diagnosis') {
    wrenchGear(c,0,0,5+22*f,f*2,lime);
    facets(c,0,0,8,35,lime,f);
  } else if (q.kind==='implode') {
    const r=q.radius*(1-part(f,0,.48));
    glow(c,0,0,r+19,violet,.71);
    if (r>.01) {
      ring(c,0,0,r,r,violet,2);
      ring(c,0,0,r,r*.49,ice,1.4,f*3);
    }
    if (q.detonate) {
      burstRing(c,0,0,f,q.radius*1.7,violet);
      facets(c,0,0,20,q.radius*1.45,violet,f);
      const s=Math.sin(Math.PI*f);
      place(c,0,0,-.35,s*1.18,s);
      shape(c,'M-67 0L-7 -4L0 -44L4 -5L73 0L4 4L0 51L-5 5Z',ice,violet,2);
      c.restore();
    }
  } else if (q.kind==='muzzle') {
    c.rotate(q.angle);
    glow(c,8,0,q.heavy ? 28 : 14,q.color,.66);
    ring(c,12+7*f,0,3+6*f,(q.heavy ? 15 : 7)+6*f,q.color,1.5);
    line(c,ice,1.42,7,-8,7,9);
    line(c,ice,1.69,2,0,20,0);
  } else return false;
  return true;
}
