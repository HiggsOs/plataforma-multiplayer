import { ink, glowBlue, shape, line, disc, ring, box, glow, cable, place, mix } from './paint.js';
import { floorY, progressOf, curve, unit } from './boss-patterns.js';
import { burstRing, dial, ivory, lilac, tau } from './arena.js';

const night='#0c1027', black='#090e21', indigo='#26284e', violet='#7363bc', pale='#e5e5ff';
const rim='#aa94ec', glint='#96e4ff';

function spindle(c,x,y,xx,yy,r,active) {
  const length=Math.hypot(xx-x,yy-y);
  place(c,x,y,Math.atan2(yy-y,xx-x),length/100,r);
  shape(c,'M-4 0L10 -8Q37 -15 71 -5L100 -2L99 3L68 7L52 5L22 9L9 8Z',night,black,2.3);
  shape(c,'M3 -3Q34 -14 68 -5L53 -2L11 3Z',indigo,null);
  shape(c,'M12 -6Q32 -11 59 -6L22 -5L9 2Z',active ? pale : violet,null);
  shape(c,'M5 8L-1 16Q15 7 32 7L27 4Z',indigo,night,1.2);
  line(c,active ? glint : '#665b95',.94,41,0,81,-2,99,1);
  c.restore();
}

function hand(c,x,y,a,side,spread,active,t) {
  place(c,x,y,a,side,1);
  shape(c,'M-7 -7Q-1 -14 8 -7L17 8L10 17L-2 19L-13 13Z',indigo,black,2.3);
  shape(c,'M-6 -4L0 -10L13 7L9 15L-1 9Z',night,null);
  for (let i=0;i<4;i++) {
    const angle=(i-1.5)*(.14+.44*spread);
    const curl=.34+(.61-spread)*.53+.09*Math.sin(4*t+i);
    place(c,(i-1.5)*6,12-Math.abs(i-1.5)*1.7,-angle,1,i===0 ? .75 : 1);
    shape(c,'M-4 -4L3 -3L4 11L1 19L-4 14Z',night,black);
    line(c,active ? lilac : violet,.89,-2,0,-2,11);
    place(c,0,14,curl);
    shape(c,'M-3 -2L3 0L3 8Q3 19 9 24Q-4 17 -3 -2Z',night,black);
    if (active) line(c,glint,.96,0,5,0,13,6,21);
    c.restore(); c.restore();
  }
  disc(c,1,6,5,black,rim,1);
  disc(c,1,6,active ? 3.4 : 1.75,active ? ivory : rim);
  if (active) glow(c,0,6,25,lilac,.58);
  c.restore();
}

function limb(c,b,t,side,upper,awake,cast,force,x,y) {
  const s=upper ? 1 : -1, phase=t*1.4+side*1.37+s;
  const wave=Math.sin(phase), kind=b.move;
  const aim=b.state==='aim', live=b.state==='live', f=progressOf(b);
  const tense=cast+force;
  const close=1-awake;
  const reach=awake*(b.phase===2 ? 1.1 : 1);
  const x0=side*23, y0=upper ? -8 : 27;
  let ex=side*(47+53*reach+7*wave), ey=upper ? -32-27*reach : 31+25*reach;
  let hx=side*(29+100*reach+11*wave), hy=upper ? -31 : 84;
  let curl=.22+wave*.07, rotation=side*(upper ? -.64 : .54);
  let active=false;
  if (kind==='grasp' && upper && (aim || live)) {
    // Cada palma persigue su propia marca. Al caer las uñas llegan a la
    // superficie del muelle en el primer fotograma activo de la columna.
    const i=b.columns.length===2
      ? ((b.columns[0]<b.columns[1])===(side<0) ? 0 : 1)
      : b.columns.findIndex(v=>(v<b.x ? -1 : 1)===side);
    if (i!==-1) {
      const wind=aim ? curve(f,0,.55) : 1;
      const t0=(aim ? b.elapsed-b.duration : b.elapsed)-i*.21;
      const drop=curve(t0,-.16,0)-curve(t0,.11,.32);
      const weight=wind*(1-curve(t0,.25,.34));
      hx=mix(hx,b.columns[i]-x,weight);
      hy=mix(hy,-86+drop*(floorY-y+44),weight);
      ex=mix(ex,hx*.63,weight);
      ey=mix(ey,-94+drop*112,weight);
      rotation=mix(rotation,0,weight);
      curl=mix(curl,.92-.71*drop,weight);
      active=weight>.15;
    }
  } else if (kind==='pull' && (aim || live)) {
    const draw=aim ? curve(f,.15,.85)*(1-curve(f,.87,1)) : 0;
    const grip=aim ? curve(f,.87,1) : force;
    ex+=side*(22*cast+4*force);
    hx+=side*(draw*49-grip*92);
    hy=mix(hy,upper ? -29 : 44,tense);
    rotation+=side*(draw*1.65+force*.38);
    curl+=cast*.61;
    active=tense>.18;
  } else if (kind==='sweep' && !upper && (aim || live)) {
    const echo=b.expert && live;
    const launch=live ? (echo ? curve(f,0,.11)-curve(f,.71,.98) : curve(f,0,.24)) : 0;
    const weight=aim ? curve(f,0,.6) : echo ? 1-curve(f,.93,1) : 1-curve(f,.56,1);
    hx=mix(hx,side*(37+109*launch),weight);
    hy=mix(hy,b.targetY-y-7,weight);
    ey=mix(ey,hy-43,weight);
    rotation=mix(rotation,side*(1.32-2.55*launch),weight);
    curl+=cast*.49;
    active=weight>.1;
  }
  ex+=side*16*close;
  ey+=wave*11;
  hy+=Math.cos(phase)*6*(active ? .05 : 1);
  hx=mix(hx,side*20,close);
  hy=mix(hy,upper ? -9 : 11,close);
  ex=mix(ex,side*30,close);
  ey=mix(ey,y0,close);
  spindle(c,x0,y0,ex,ey,upper ? 1.2 : .96,active);
  spindle(c,ex,ey,hx,hy,upper ? .9 : .73,active);
  disc(c,ex,ey,9,night,active ? glint : '#9286ca',1.13);
  ring(c,ex,ey,6,6,violet,1.5,0,phase,phase+3.8);
  disc(c,ex,ey,2.5,active ? ivory : violet);
  hand(c,hx,hy,rotation,side,curl,active,t);
}

function mantle(c,t,open,pull,phase) {
  // Cola de filamentos. Las raíces forman una capa y los extremos se
  // retrasan respecto al movimiento del torso.
  for (let j=-5;j<=5;j++) {
    const width=3+(5-Math.abs(j))*.95;
    const x=j*6, y=27;
    const length=(80+Math.cos(j*53)*28-Math.abs(j)*5)*(.42+open*.67);
    const spin=t*2.2+j*1.31;
    const dx=x*(1.37+pull*.9)+Math.sin(spin)*14;
    c.beginPath(); c.moveTo(x-width,y);
    c.bezierCurveTo(x*1.8-width,y+24,dx-19,y+length*.66,dx,y+length);
    c.quadraticCurveTo(dx+3,y+length-24,x+width,y-2);
    c.fillStyle=j%3 ? night : indigo; c.fill();
    if (!(j%3)) cable(c,x,y+7,dx,y+length-2,Math.cos(spin)*21,violet,.9);
  }
  for (const side of [-1,1]) {
    place(c,side*13,16,side*(.19*pull+.055*Math.sin(t)),side,1);
    shape(c,'M-19 -25Q23 -47 39 -26L56 -19L45 -14Q69 39 38 82L34 62L15 84Q25 51 -10 39Z',night,black,1.8);
    shape(c,'M9 -15L30 -24L45 -18L36 -10L52 17L43 12L40 48L28 14Z',indigo,null);
    shape(c,'M31 -19L46 -19L37 -12L40 3Z',phase===2 ? '#f2ad9d' : violet,null);
    line(c,rim,.78,29,-13,35,4,35,30);
    c.restore();
  }
}

function mask(c,t,opening,charge,phase,look) {
  const light=phase===2 ? '#ffc29a' : glint;
  shape(c,'M-39 -39L-8 -29L0 -53L8 -29L39 -39Q43 3 27 36L0 59L-27 36Q-43 3 -39 -39Z',night,black,2.4);
  for (const side of [-1,1]) {
    place(c,0,0,0,side,1);
    // Viseras de obsidiana y espolones de nácar.
    shape(c,'M4 -26L23 -38L49 -72L44 -43L50 -52L43 -18L31 13L29 32L7 52L16 22L10 1Z',indigo,black,2.25);
    shape(c,'M12 -27L24 -36L46 -66L36 -35L44 -39L32 -14L25 -7Z','#4d427d',null);
    shape(c,'M12 -26L26 -38L45 -65L27 -30Z',rim,null);
    shape(c,'M12 44L24 11L31 7L27 29Z',violet,null);
    line(c,phase===2 ? light : rim,1.2,42,-33,30,-9,28,7,17,27);
    if (phase===2) line(c,light,1.23,43,-49,31,-36,37,-34,22,-25,27,-21);
    c.restore();
  }
  shape(c,'M0 -85L15 -30L0 -18L-15 -30Z',indigo,black,2);
  shape(c,'M0 -78L7 -35L0 -27L-3 -43Z',violet,null);
  line(c,light,1,0,-65,0,-42);
  disc(c,0,0,30,black,'#302752',2);
  ring(c,0,0,28,28,'#6957a0',2,0,.27,2.87);
  ring(c,0,0,28,28,light,1.6,0,3.45,6);
  place(c,0,0,0,1,Math.max(.045,opening));
  shape(c,'M-35 0Q-5 -38 35 0Q4 39 -35 0Z','#a6a8e9',pale,1.55);
  const pupilX=look*6;
  disc(c,pupilX,0,19,night,pale,1.1);
  ring(c,pupilX,0,15,15,light,2,0,-t*1.6,4.8-t*1.6);
  disc(c,pupilX,0,10+charge*4,light);
  place(c,pupilX,0,0,.26+.24*charge,1);
  disc(c,0,0,11,black); c.restore();
  disc(c,pupilX+6,-8,3.4,'#fff');
  c.restore();
  glow(c,0,0,43+36*charge,light,opening*(.19+.31*charge));
  shape(c,'M-5 34L0 27L5 34L0 45Z',light,null);
}

export function drawWitness(c,w) {
  const b=w.witness,t=w.fxTime,f=progressOf(b), down=b.state==='down';
  const awake=down ? 1-curve(f,.17,.94) : b.state==='wake' ? curve(f,0,.82) : Number(b.engaged);
  const aim=b.state==='aim', live=b.state==='live';
  const pull=aim ? curve(f,0,.98) : 0;
  const force=live ? 1-curve(f,.39,1) : 0;
  const turn=b.state==='turn' ? Math.sin(f*Math.PI) : 0;
  const recoil=b.shock;
  const x=b.x+Math.sin(t*1.07)*6*awake;
  const y=b.y-11+Math.sin(t*1.8)*6-32*turn-19*pull+19*recoil+17*(1-awake);
  const look=w.players.find(p=>!p.dead);
  const focus=look ? Math.tanh((look.x+look.w/2-x)/82) : 0;
  const pinch=aim && b.move==='pull' ? pull : 0;
  place(c,x,y);
  for (const pin of w.enemies) {
    if (pin.kind!=='pin') continue;
    const slack=!pin.hp ? curve(progressOf(pin),0,1) : 0;
    if (slack===1) continue;
    const dx=pin.x-x, dy=pin.y-28-y;
    const k=1-slack;
    const endY=dy*k-Math.sin(slack*Math.PI)*60;
    const sag=pin.exposed ? 76 : 38-58*pull;
    cable(c,0,0,dx*k,endY,sag,night,4.4);
    cable(c,0,0,dx*k,endY,sag,pin.exposed ? glowBlue : rim,1.35);
    for (let j=0;j<5;j++) {
      const u=(j/5+t*.45)%1;
      disc(c,dx*k*u,endY*u+2*sag*u*(1-u),1.8,pin.exposed ? glowBlue : pale);
    }
  }
  c.globalAlpha*=.55+.45*awake;
  const size=.39+.61*awake;
  glow(c,0,0,177*size,'#a782ff',.53);
  place(c,0,0,0,size,size);
  const radius=89+11*turn+pinch*18;
  dial(c,radius,t*.16+(b.phase-1)*.9,lilac);
  for (let i=0;i<3;i++) {
    const a=t*(i%2===0 ? .52 : -.66)+i*2.2;
    ring(c,0,0,radius+9+i*6,radius+7,lilac,.86,0,a,a+2.6);
  }
  for (let j=0;j<9;j++) {
    const a=-t*.23+j*tau/9, r=radius+15+5*Math.sin(t*1.62+j);
    place(c,Math.cos(a)*r,Math.sin(a)*r,a);
    shape(c,'M-4 0L-1 -11L4 -4L3 5L-1 12Z',night,rim,.9);
    c.restore();
  }
  mantle(c,t,awake,pinch,b.phase);
  c.restore();
  if (awake>.02) {
    c.save(); c.globalAlpha*=unit(awake*2.7);
    for (const side of [-1,1]) {
      for (const upper of [false,true]) limb(c,b,t,side,upper,awake,pull,force,x,y);
    }
    c.restore();
  }
  place(c,0,0,focus*.075+turn*.3,size,size);
  const blink=aim || live ? 1 : 1-Math.max(0,Math.sin(t*1.8))**108;
  mask(c,t,awake*blink*(1-turn*.87),Math.max(pull,recoil),b.phase,focus);
  c.restore();
  if (b.state==='turn' || b.state==='wake' || down) {
    burstRing(c,0,0,f,down ? 235 : 186,lilac);
    if (f>.32) burstRing(c,0,0,(f-.32)/.68,132,glint);
  }
  c.restore();
}

export function drawAnchor(c,e,t) {
  const down=!e.hp, f=down ? curve(progressOf(e)) : 0, open=e.exposed && !down;
  const color=open ? glowBlue : '#d3bdff';
  place(c,e.x,e.y);
  box(c,-17,-6,34,7,'#38425b',2,ink);
  for (const side of [-1,1]) {
    place(c,side*7,-5,side*(.08+f*1.3),side,1);
    shape(c,'M-4 -3L1 -32L6 -38L9 -9L7 2Z','#455169');
    line(c,'#cd9966',1.7,3,-27,5,-12);
    c.restore();
  }
  place(c,0,-25+f*17+(down ? 0 : Math.sin(t*3)*2),Math.PI/4);
  box(c,-11,-11,22,22,down ? indigo : night,3,ink,1.6);
  box(c,-8,-8,16,16,down ? ink : color,2,ivory,1.1);
  box(c,-4,-4,8,8,down ? indigo : ivory,1);
  c.restore();
  for (const side of [-1,1]) {
    place(c,side*10,-13,side*(f*1.21+(open ? .75 : -.11)),side,1);
    shape(c,'M-4 6L-9 -17L-5 -30L6 -18L8 2Z',down ? night : indigo,ink);
    line(c,down ? violet : color,1.62,-5,-26,4,-15,5,-3);
    c.restore();
  }
  if (open) {
    glow(c,0,-25,39,glowBlue,.75);
    ring(c,0,-25,21+Math.sin(t*6)*2,22,glowBlue,1.14);
  } else if (!down) {
    ring(c,0,-24,20,25,rim,.97);
    if (e.block>0) glow(c,0,-24,30,lilac,e.block*4);
  }
  c.restore();
}
