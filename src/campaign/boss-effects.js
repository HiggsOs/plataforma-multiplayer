import { ink, glowBlue, line, disc, ring, box, glow, shape, place } from './paint.js';
import { arenas, floorY, curve, progressOf, unit, rebounds } from './boss-patterns.js';
import { arcLight, burstRing, ivory, amber, flame, lilac, tau } from './arena.js';

const frost='#d8faff', violet='#9a84fb';
const dock=floorY;

// El contorno deja de ser discontinuo justo antes del impacto. La espiga
// interior se comprime hasta tocar el suelo en el primer fotograma de daño.
function mark(c,x,y,f,color) {
  const d=10+18*(1-f);
  place(c,x,y-d);
  c.globalAlpha*=.64+.36*f;
  shape(c,'M-7 -4L0 0L7 -4L0 7Z',f>.77 ? ivory : color,ink,1.25);
  line(c,color,1.6,0,-9,0,-3);
  c.restore();
}

function edges(c,z,color) {
  const u=z.amount;
  c.save();
  if (!z.active) {
    c.globalAlpha*=.63+.37*u;
    if (u<.69) c.setLineDash([4,6]);
  }
  const width=z.active ? 2.3 : .86+.57*u;
  for (const x of [z.x0,z.x1]) line(c,z.active || u>.87 ? ivory : color,width,x,z.y0,x,z.y1);
  c.restore();
}

function sparks(c,x,y,t,color,n=14) {
  c.save();
  c.globalAlpha*=1-curve(t,.47,1);
  for (let i=0;i<n;i++) {
    const v=(i+1)*341.46;
    const u=unit(t*(1+(i%3)*.41));
    const vx=Math.cos(v)*(9+i*2.6), vy=-16-Math.abs(Math.sin(v))*58;
    const px=x+vx*u, py=y+vy*u+12*u*u;
    line(c,i%3 ? color : ivory,i%2 ? 1.55 : .95,px,py,px+.21*vx,py+.16*vy);
  }
  c.restore();
}

function column(c,z,ghost,t) {
  const x=(z.x0+z.x1)/2, r=(z.x1-z.x0)/2;
  const f=z.amount, color=ghost ? lilac : amber;
  const g=c.createLinearGradient(0,z.y0,0,z.y1);
  g.addColorStop(0,color+'00');
  g.addColorStop(.52,color+(z.active ? '8e' : '19'));
  g.addColorStop(1,color+(z.active ? 'c1' : '44'));
  box(c,z.x0,z.y0,r*2,z.y1-z.y0,g);
  edges(c,z,color);
  if (!z.active) {
    c.save();
    c.globalAlpha*=.53+.47*f;
    const radius=r*(1.7-.7*f);
    ring(c,x,dock-3,radius,6,color,1.3);
    line(c,color,.9,x,z.y0,x,dock);
    line(c,ivory,1.6,z.x0,dock-2,z.x1,dock-2);
    for (let i=0;i<3;i++) mark(c,x,dock-i*96,f,color);
    c.restore();
    const y=dock-258+148*curve(f,.26,.96);
    place(c,x,y);
    if (!ghost) {
      glow(c,0,0,32,amber,f*.42);
      shape(c,'M-3 -18L0 -39L3 -18L11 -9L0 28L-11 -9Z',ink,amber,1.7);
      shape(c,'M-3 -7L0 -14L3 -7L0 21Z',ivory,null);
    } else {
      ring(c,0,0,12,12,lilac,1.51,0,-Math.PI*.5,tau*f-Math.PI*.5);
      shape(c,'M-8 0Q0 -10 8 0Q0 10 -8 0Z',frost,ink);
      disc(c,0,0,3,ink);
    }
    c.restore();
    return;
  }
  const bright=ghost ? frost : ivory;
  place(c,x,dock,0,1-curve(f,.5,1)*.75,1);
  const len=dock-z.y0;
  const width=r*(1-.31*f);
  line(c,color,width,0,-len,0,-5);
  line(c,bright,width*.47,0,-len,0,-3);
  for (const side of [-1,1]) {
    const sx=side*r*.75;
    arcLight(c,sx,-len,sx*.55,-6,bright,t,4);
    place(c,0,0,0,side*width/17,1);
    shape(c,'M0 -1L-2 -76L8 -34L13 -158L17 -81L10 -19Z',bright,null);
    c.restore();
  }
  c.restore();
  glow(c,x,dock-15,73,color,.68-f*.27);
  ring(c,x,dock-2,r*(1+f),6,bright,2.2);
  sparks(c,x,dock-3,f,color);
}

// El barrido del Testigo viaja a ras del suelo o de la pasarela según la
// altura del objetivo al comenzar. El aviso conserva esa altura al saltar.
function stripe(c,z,side,ghost,t,returning=false) {
  const f=z.amount, y=(z.y0+z.y1)/2;
  const color=ghost ? lilac : flame;
  const bright=ghost ? frost : ivory;
  const x=side>0 ? z.x0 : z.x1, length=z.x1-z.x0;
  place(c,x,y,0,side,1);
  if (!z.active) {
    const rad=y-z.y0;
    box(c,0,-rad,length,rad*2,color+'35');
    c.save();
    c.globalAlpha*=.58+f*.4;
    if (f<.68) c.setLineDash([7,6]);
    for (const s of [-1,1]) line(c,color,1,0,rad*s,length,rad*s);
    line(c,f>.8 ? bright : color,1.6,0,0,length,0);
    c.restore();
    for (let i=0;i<length/76;i++) {
      const d=(i*76+f*74)%length;
      line(c,bright,1.45,d-5,-5,d,0,d-5,5);
    }
    glow(c,4,0,41,color,.26+.5*f);
    ring(c,0,0,7+8*f,rad+5+f*6,bright,1.36);
  } else if (ghost) {
    const rim=returning ? '#ffc48f' : lilac;
    const trail=c.createLinearGradient(-98,0,23,0);
    trail.addColorStop(0,violet+'00'); trail.addColorStop(1,lilac+'d3');
    shape(c,'M-102 -4L1 -12L-17 -23L20 -14L31 0L17 17L-38 21L-8 11L-96 8Z',trail,null);
    shape(c,'M-11 -34Q59 -9 12 24L-9 34Q34 -5 -11 -34Z',rim,ink,1.9);
    shape(c,'M-6 -28Q50 -6 -4 30Q37 0 -6 -28Z',frost,null);
    glow(c,16,0,41,rim,.67);
    line(c,frost,1.7,-44,0,24,0);
    disc(c,18,0,5,ink,lilac,1);
    disc(c,18,0,2.21,frost);
  } else {
    const r=7+2*Math.sin(t*63);
    line(c,flame,20,0,0,length,0);
    line(c,amber,r+5,0,0,length,0);
    line(c,ivory,r-1,0,0,length,0);
    for (let i=0;i<length;i+=88) {
      arcLight(c,i,-8,Math.min(length,i+88),-8,ivory,t,4);
      arcLight(c,i,8,Math.min(length,i+88),8,ivory,t,4);
      ring(c,i+17,0,4,12+6*Math.sin(i+t*33),ivory,1.35);
    }
    glow(c,length,0,61,amber,.9);
    sparks(c,length,0,f,amber);
  }
  c.restore();
}

function field(c,z,t,pull) {
  const x=(z.x0+z.x1)*.5, r=(z.x1-z.x0)*.5;
  const color=pull ? violet : flame, light=pull ? lilac : amber;
  const f=z.amount, blast=z.active;
  const g=c.createLinearGradient(0,z.y0,0,dock);
  g.addColorStop(0,color+'00');
  g.addColorStop(.53,color+(blast ? '66' : '18'));
  g.addColorStop(1,color+(blast ? 'ce' : '5a'));
  box(c,z.x0,z.y0,2*r,dock-z.y0,g);
  edges(c,z,light);
  line(c,light,2.3,z.x0,dock-3,z.x1,dock-3);
  if (pull) {
    for (const side of [-1,1]) {
      for (let i=0;i<21;i++) {
        const u=(i*.383+t*(blast ? 1.38 : .53))%1;
        const x0=x+side*r*(1.2-u), y0=dock-7-(i*131)%243;
        const s=blast ? 3 : 1;
        c.save();
        c.globalAlpha*=(.31+.47*f)*Math.sin(u*Math.PI);
        line(c,frost,1.34*s,x0,y0,x0+side*(14+17*f)*s,y0+4*Math.sin(i));
        c.restore();
      }
    }
    if (blast) {
      burstRing(c,x,dock-106,f,221,lilac);
      line(c,lilac,9,x,dock-13,x,-124);
      line(c,frost,2.5,x,dock-13,x,-124);
      for (let i=0;i<5;i++) {
        const u=(i*.2+f)%1;
        ring(c,x,dock-137,u*r,52+u*96,lilac,1.7,-.25);
      }
      glow(c,x,dock-107,151,lilac,.56);
    }
  } else if (blast) {
    for (let i=0;i<19;i++) {
      const u=(f*2+i*.571)%1;
      const x0=z.x0+(i+.5)*2*r/19;
      const l=119+Math.sin(i*751)*87;
      place(c,x0,dock-1,0,.6+u,.34+u);
      shape(c,'M-13 0L-10 -55L-6 -38L-4 -115L2 -171L6 -57L11 -87L13 -19L10 0Z',i%3 ? amber+'c4' : ivory+'ad',null);
      line(c,ivory,1.3,0,-8,2,-l);
      c.restore();
    }
    for (const edge of [z.x0,z.x1]) {
      arcLight(c,edge,z.y0,edge,dock,ivory,t,7);
      glow(c,edge,dock-56,68,amber,.68);
    }
  }
  if (blast) sparks(c,x,dock,f,light,29);
  else {
    for (let i=0;i<6;i++) {
      const u=(i+.5)/6;
      mark(c,z.x0+2*r*u,dock-4,f,light);
      if (!pull) {
        const px=z.x0+2*r*u;
        const progress=(t*.78+i*.42)%1;
        line(c,amber+'9a',1.3,px,dock-progress*234,px,dock-progress*234-12-19*f);
      }
    }
  }
}

export function runway(c,b,z) {
  const dir=b.dir, distance=z.x1-z.x0, f=z.amount;
  const back=dir>0 ? z.x0 : z.x1;
  place(c,back,dock,0,dir,1);
  if (!z.active) {
    const g=c.createLinearGradient(0,-65,0,0);
    g.addColorStop(0,flame+'08'); g.addColorStop(1,flame+'6c');
    box(c,0,-65,distance,65,g);
    line(c,flame,1.5,0,-65,distance,-65,distance,-2,0,-2);
    for (let k=0;k<distance/38;k++) {
      const x=(k*38+f*114)%distance;
      line(c,f>.72 ? ivory : amber,2.3,x-8,-42,x,-33,x-8,-24);
    }
    const x=distance-6;
    ring(c,x,-32,14,27,ivory,1.22);
    disc(c,x,-32,3,ivory);
  } else {
    place(c,distance,0);
    glow(c,-10,-29,52,flame,.63);
    shape(c,'M-32 -71L-3 -58L3 -31L-8 -7L-40 0L-13 -31Z',amber,ivory,1.88);
    for (let i=0;i<6;i++) line(c,i%2 ? ivory : flame,1.53,-13,-7-i*10,-88-47*Math.sin(f*25+i),-7-i*10);
    c.restore();
  }
  c.restore();
}

function hammer(c,b,z) {
  const x=(z.x0+z.x1)*.5, r=(z.x1-z.x0)*.5;
  const f=z.amount;
  if (!z.active) {
    const g=c.createLinearGradient(0,z.y0,0,dock);
    g.addColorStop(0,amber+'14'); g.addColorStop(1,flame+'86');
    box(c,z.x0,z.y0,r*2,dock-z.y0,g);
    edges(c,z,amber);
    line(c,amber,1.7,z.x0,z.y0,z.x1,z.y0);
    ring(c,x,dock-2,r,8,ivory,1.8);
    ring(c,x,dock-2,r+24*(1-f),8,flame,1.6);
    for (const s of [-1,0,1]) {
      mark(c,x+s*r*.67,dock-3,f,amber);
      mark(c,x+s*r*.67,dock-86,f,amber);
    }
    // Ondas rasantes, incluso fuera de la marca de aterrizaje.
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const dx=x+side*(r+11+i*11);
        line(c,amber,1.7,dx,dock-25,dx+6*side,dock-17,dx,dock-9);
      }
    }
  } else if (r>30) {
    edges(c,z,ivory);
    box(c,z.x0,z.y0,r*2,dock-z.y0,amber+'61');
    burstRing(c,x,dock-13,unit(b.elapsed/.2),104,ivory);
    sparks(c,x,dock,unit(b.elapsed/.23),amber,31);
  } else {
    const side=Math.sign(x-b.x);
    place(c,x,dock,0,side,1);
    shape(c,'M-63 -1L-34 -11L-44 -14L-23 -14L-27 -29L-6 -18L-9 -38L11 -23L17 0Z',flame,ink,1.7);
    shape(c,'M-51 0L-2 -12L-6 -31L8 -19L16 -2Z',amber,ivory,1.4);
    glow(c,3,-5,31,amber,.7);
    sparks(c,-18,-3,(b.elapsed*6)%1,amber,6);
    c.restore();
  }
}

export function drawBossDanger(c,w,behind=false) {
  const b=w.duel;
  if (!b?.regions.length) return;
  // Las garras deben verse contra la columna al tocar el muelle. El barrido
  // sale de las manos y viaja delante del cuerpo.
  const background=b.move==='pull' || b.move==='grasp' && b.state==='live';
  if (background!==behind) return;
  const t=w.fxTime, room=arenas[b.kind];
  c.save();
  c.beginPath();
  c.rect(room.left,-800,room.right-room.left,dock+825);
  c.clip();
  if (b.move==='iris') {
    const left=b.regions[0].x1, right=b.regions[1].x0;
    const u=progressOf(b);
    const g=c.createLinearGradient(0,dock-94,0,dock);
    g.addColorStop(0,glowBlue+'00'); g.addColorStop(1,glowBlue+'46');
    box(c,left,dock-94,right-left,94,g);
    line(c,glowBlue,2,left,dock-3,right,dock-3);
    for (const side of [-1,1]) {
      for (let i=0;i<3;i++) {
        const x=b.targetX+side*(17+i*10+10*(1-u));
        line(c,glowBlue,2,x,dock-28,x-6*side,dock-22,x,dock-16);
      }
    }
  }
  b.regions.forEach((z,i)=>{
    switch (b.move) {
      case 'grasp': case 'rain': column(c,z,b.move==='grasp',t); break;
      case 'beam': stripe(c,z,b.dir,false,t); break;
      case 'sweep': {
        const back=rebounds(b);
        const side=i===0 ? -1 : 1;
        stripe(c,z,side*(back ? -1 : 1),true,t,back);
        if (b.expert && !back) {
          // Flechas en los muros anuncian la onda de vuelta antes del rebote.
          const x=side<0 ? room.left : room.right;
          place(c,x,b.targetY,0,-side,1);
          glow(c,4,0,25,amber,.46);
          for (const i of [0,1]) {
            const a=i*7;
            line(c,amber,2.3,a,-17,a+10,0,a,17);
          }
          c.restore();
        }
        break;
      }
      case 'pull': case 'iris': field(c,z,t,b.move==='pull'); break;
      case 'lunge': runway(c,b,z); break;
      case 'slam': hammer(c,b,z); break;
    }
  });
  c.restore();
}
