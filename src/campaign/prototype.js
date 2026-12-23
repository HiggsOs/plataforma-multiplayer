import { ink, brass, glowBlue, shape, line, disc, ring, box, glow, cable, place, mix } from './paint.js';
import { progressOf, curve, floorY, unit } from './boss-patterns.js';
import { arcLight, burstRing, dial, ivory, amber, flame, tau } from './arena.js';

const black='#07121e', base='#1c2b38', iron='#485960', edge='#91a69f';
const oxide='#813933', vermilion='#d64c27', ochre='#d88942', bone='#f1d9ab';
const sides=[-1,1];

// Un mecanismo telescópico conserva el grosor de los dientes y del vástago
// mientras se comprime. Ambos extremos son los pivotes de las piezas contiguas.
function piston(c,x,y,xx,yy,d) {
  const len=Math.hypot(xx-x,yy-y);
  place(c,x,y,Math.atan2(yy-y,xx-x));
  box(c,0,-d*.36,len,.72*d,iron,d*.19,ink,2);
  line(c,edge,1.5,0,-d*.22,len,-d*.22);
  box(c,-3,-d*.5,len*.63+3,d,base,2,ink,1.8);
  box(c,1,-d*.39,len*.54,d*.26,iron);
  for (let i=0;i<3;i++) box(c,len*.4+i*3,-d*.46,1.6,d*.92,i===2 ? ochre : edge);
  disc(c,0,0,d*.55,iron,ink,1.6);
  disc(c,0,0,d*.29,black,brass,1);
  c.restore();
}

function leg(c,side,pose,t) {
  const {dx,dy,off,drive,jump,sleep,heat}=pose;
  const hx=side*13+dx, hy=dy+22;
  const fx=side*(34+off*7+9*sleep)+drive*side*18;
  const fy=-8-jump*(5+side*5);
  const kx=side*(30+14*sleep+6*off)+dx*.65;
  const ky=mix(hy,fy,.5)-6-jump*13-side*drive*7;
  piston(c,hx,hy,kx,ky,17);
  piston(c,kx,ky,fx,fy,13);
  place(c,fx,fy,side*jump*.49,side,1);
  shape(c,'M-13 -5L-5 -11H8L19 -3L21 5L14 8H-12Z',iron,ink,2.4);
  shape(c,'M-2 -8L7 -10L20 -2L11 0L6 -4H-8Z',ochre,null);
  box(c,-13,2,35,6,black,1.4);
  for (let i=-1;i<3;i++) box(c,i*8-2,3,5,3,iron,1);
  if (jump) {
    const flameY=16+7*Math.sin(37*t+side);
    place(c,2,6,0,1,jump*flameY/22);
    shape(c,'M-10 0L-6 17L-3 9L1 27L5 13L8 18L10 0Z',flame,null);
    shape(c,'M-5 0L0 17L5 0Z',ivory,null);
    c.restore();
    glow(c,2,12,19,amber,.65*jump);
  }
  c.restore();
  place(c,kx,ky,side*(.12-drive*.3),side,1);
  shape(c,'M-11 -10L5 -13L16 -4L11 14L-2 18L-10 8Z',oxide,ink,1.96);
  shape(c,'M-10 -10L5 -13L15 -4L9 1L3 -5L-9 -2Z',bone,null);
  disc(c,1,1,8,base,black,1.4);
  disc(c,1,1,4,heat,ink,1.6);
  c.restore();
}

function gauntlet(c,x,y,a,side,spread,heat,charge) {
  place(c,x,y,0,side,1);
  c.rotate(a);
  shape(c,'M-22 -9L-11 -18L12 -18L26 -11L26 11L16 19L-13 16L-22 6Z',oxide,ink,2.5);
  box(c,-20,-9,43,18,black,3);
  box(c,4,-6,23,12,iron,3,ink);
  box(c,18,-10,8,20,brass,2,ink);
  box(c,23,-8,4,16,heat,1);
  for (const s of sides) {
    place(c,-5,9*s,-s*spread*.39,1,s);
    shape(c,'M-10 0L8 -4L25 -3L35 -9L31 3L13 11L-9 10Z',iron,ink,1.8);
    shape(c,'M-9 0L10 -3L26 -1L34 -7L29 1L12 4L-9 6Z',s<0 ? bone : ochre,null);
    line(c,heat,1,9,7,22,4,27,1);
    c.restore();
  }
  shape(c,'M-24 -10L-11 -21L3 -17L14 -10L11 3L2 16L-12 16L-22 8Z',vermilion,black,1.8);
  shape(c,'M-22 -10L-10 -20L3 -16L10 -10L-12 -12L-22 -4Z',ochre,null);
  disc(c,-6,-1,11,iron,black,1.7);
  disc(c,-6,-1,7,black,brass,1.3);
  line(c,heat,2.8,-9,2,-3,-4);
  if (charge>.01) {
    glow(c,26,0,19+charge*19,amber,.78*charge);
    disc(c,27,0,charge*6,ivory);
    ring(c,27,0,5*charge,17*charge,ivory,1.3);
  }
  c.restore();
}

function arm(c,b,t,side,pose) {
  const {dx,dy,off,drive,load,sleep,heat,beam,leap,smash,rain,iris,brace,fold,stagger}=pose;
  const front=b.dir===side;
  const wave=Math.sin(t*2+side*.7);
  const sx=dx+side*35, sy=dy-7;
  let ex=dx+side*(62+wave*3), ey=dy+16+off*4;
  let hx=65+off*11,hy=-36+wave*3, angle=1.17;
  let power=0;
  if (front && beam) {
    const goal=b.targetY-floorY;
    hx=mix(hx,61-10*b.shock,beam);
    hy=mix(hy,goal,beam);
    ex=mix(ex,side*38,beam);
    ey=mix(ey,goal+Math.sign(-60-goal)*25,beam);
    angle=mix(angle,0,beam);
    power=load;
  }
  if (brace || drive) {
    const weight=brace+drive;
    ex+=side*(front ? -19 : 15)*weight;
    ey-=front ? 35*weight : 0;
    hx+=front ? -22*weight : 13*weight;
    hy=mix(hy,front ? -34 : -59,weight);
    angle=mix(angle,front ? .18 : .63,weight);
    power=front ? load : 0;
  }
  if (leap || smash) {
    const weight=unit(leap+smash);
    ex=mix(ex,side*65,weight);
    ey=mix(ey,-108,leap);
    hx=mix(hx,49,weight);
    hy=mix(mix(hy,-130,leap),-33,smash);
    angle=mix(mix(angle,-1.79,leap),1.52,smash);
    power=load;
  }
  if (rain || iris) {
    const weight=rain+iris;
    ex=mix(ex,side*62,weight);
    ey=mix(ey,-66-34*rain,weight);
    hx=mix(hx,86+10*iris,weight);
    hy=mix(hy,-81-45*rain+wave*3,weight);
    angle=mix(angle,-1.34*rain-.34*iris,weight);
    power=load;
  }
  if (stagger) {
    // El puño que encuentra la parada retrocede hacia el hombro. El otro
    // brazo se abre para equilibrar el peso, con los pies aún en el muelle.
    ex+=side*stagger*(front ? -18 : 19);
    ey-=stagger*(front ? 60 : 24);
    hx+=stagger*(front ? -26 : 28);
    hy-=stagger*(front ? 82 : 33);
    angle-=stagger*(front ? 2.39 : .72);
  }
  ex=mix(ex,side*(61+fold*10),sleep);
  ey=mix(ey,-34,sleep);
  hx=mix(hx,52+fold*32,sleep)*side;
  hy=mix(hy,-20,sleep);
  angle=mix(angle,.18,sleep);
  cable(c,sx,sy,hx,hy,24+11*off,black,5);
  cable(c,sx,sy,hx,hy,24+11*off,brass,1.1);
  piston(c,sx,sy,ex,ey,20);
  piston(c,ex,ey,hx,hy,17);
  gauntlet(c,hx,hy,angle,side,power,heat,power);
}

// Cubiertas con el perfil de la proa de la Peregrina. Primero protegen el
// pecho, después orbitan y por último quedan tendidas junto al armazón.
function shell(c,b,t,pose,side,upper) {
  const {dx,dy,fold,off,heat,load,rain,iris}=pose;
  const phase=upper ? 2 : 3;
  const turn=b.state==='turn' && b.phase===phase;
  const f=progressOf(b);
  const loose=b.phase<phase ? 0 : turn ? curve(f,.07,.69) : 1;
  const spin=turn ? Math.sin(f*Math.PI) : 0;
  const a=t*1.7+side*.6+(upper ? 0 : 2);
  const pulse=Math.sin(a);
  const flap=1-off*.12+.14*load;
  const height=upper ? 52 : 10;
  const x0=dx+side*((upper ? 31 : 25)+off*14);
  const y0=dy+(upper ? -16 : 11);
  const tx=side*((upper ? 69 : 100)*flap+Math.cos(a)*7+19*iris);
  const ty=dy-height-6*pulse-15*load-(upper ? 11 : 45)*rain;
  let x=mix(x0,tx,loose)+side*spin*32;
  let y=mix(y0,ty,loose)-spin*41;
  let tilt=side*((upper ? .27 : -.33)+loose*((upper ? .38 : 1.63)+pulse*.083-rain*.4)+spin*1.7);
  const drop=b.state==='down' ? curve(f,upper ? .25 : .13,upper ? .82 : .65) : 0;
  x=mix(x,side*(upper ? 101 : 139),drop);
  y=mix(y,-13,drop)-Math.sin(drop*Math.PI)*41;
  tilt=mix(tilt,side*(upper ? 1.52 : 1.75),drop);
  if (loose>0 && !drop) {
    const cx=dx+side*26;
    cable(c,cx,dy,x,y,10,amber+'77',1.1);
    if (load>.62 || spin>.14) arcLight(c,cx,dy,x,y,amber,t);
    glow(c,x,y,49,flame,.14+.3*load);
  }
  place(c,x,y,tilt,side*(upper ? 1 : .9),upper ? 1 : .8);
  shape(c,'M-14 -8L1 -23L16 -39L12 -15L18 -19L14 13L5 24L-9 20L-17 9Z',oxide,black,2.8);
  shape(c,'M-13 -7L13 -34L9 -10L15 -15L6 6L-13 15Z',fold>.62 ? iron : bone,ink,1.42);
  shape(c,'M-12 -5L3 -19L-4 0L-13 12Z',fold>.62 ? base : ochre,null);
  shape(c,'M-6 13L6 5L13 -5L12 12L4 21L0 21Z',iron,black,1);
  line(c,heat,1.6,3,17,9,10,10,5);
  line(c,black,1.15,-3,5,4,-4,7,-13);
  disc(c,-7,6,2.8,black); disc(c,-7,6,1.55,heat);
  if (loose && !drop) {
    line(c,heat,1.5,13,-34,9,-10,15,-15);
    if (load>.1) glow(c,11,-26,22,heat,load*.61);
  }
  c.restore();
}

function reactor(c,b,t,pose) {
  const {off,heat,load,fold,sleep}=pose;
  const open=pose.open;
  const color=off>.02 ? glowBlue : heat;
  const charge=load*(1-off);
  const r=15+off*7+charge*2;
  disc(c,0,0,29,oxide,black,2.6);
  disc(c,0,0,25,iron,brass,1.8);
  disc(c,0,0,22,black,ink,2);
  ring(c,0,0,r,r,color,1.6);
  place(c,0,0,t*.28+off*.92);
  for (let i=0;i<5;i++) {
    c.rotate(tau/5);
    place(c,0,-20-off*6,-.4+off*.48);
    shape(c,'M-13 -3L2 -9L12 -4L8 4L0 11L-9 10L-5 4Z',b.hurt>.11 ? ivory : base,black,1.4);
    shape(c,'M-10 -2L2 -8L9 -4L-4 2Z',iron,null);
    line(c,color,1.7,-6,6,1,7,5,3);
    c.restore();
  }
  c.restore();
  disc(c,0,0,r*.66,black,brass,1.3);
  if (open) {
    const beat=1+Math.sin(t*13)*.076;
    glow(c,0,0,50*beat,glowBlue,.77);
    ring(c,0,0,32,32,glowBlue,1.65,0,-Math.PI*.5,(1.5-2*progressOf(b))*Math.PI);
    place(c,0,0,0,beat,beat);
    shape(c,'M0 -14L11 -1L0 14L-11 -1Z',glowBlue,black,2);
    shape(c,'M0 -9L6 -1L0 9L-6 -1Z','#fcfff3',null);
    c.restore();
  } else {
    glow(c,0,0,36+25*charge,flame,(1-sleep)*(.4+.4*charge));
    disc(c,0,0,6+charge*4,color);
    if (!fold) disc(c,1,-1,3+charge*3,ivory);
    if (b.block>0) {
      ring(c,0,0,35,38,amber,1.3);
      glow(c,0,0,40,amber,b.block*3);
    }
  }
}

function torso(c,b,t,pose) {
  const {dx,dy,heat,fold,sleep,off,load,drive,tilt}=pose;
  place(c,dx,dy,tilt);
  shape(c,'M-45 -20L-24 -40H24L45 -20L41 18L19 31L0 39L-19 31L-41 18Z',base,black,3);
  shape(c,'M-31 -18L-12 -34H12L31 -18L26 22L0 36L-26 22Z',oxide,black,2);
  for (const side of sides) {
    place(c,side*30,-12,0,side,1);
    shape(c,'M-22 -18L-6 -26L13 -22L25 -6L20 8L2 12L-12 6Z',iron,black,2);
    shape(c,'M-12 -20L-4 -31L12 -26L25 -10L1 -14Z',brass,black,1.7);
    line(c,bone,1.5,-4,-29,11,-24,20,-14);
    disc(c,8,0,13,base,ink,1.74);
    disc(c,8,0,9,oxide,black,1.25);
    for (let i=0;i<3;i++) line(c,heat,1.7,3+i*4,3,5+i*4,-3);
    c.restore();
  }
  // La cabeza orienta el visor sin invertir ni desplazar el cuerpo entero.
  place(c,pose.look*4,-42+12*sleep+off*5+drive*4,pose.look*(off*.17-.062));
  shape(c,'M-21 -3L-27 -31L-11 -22L0 -37L11 -22L27 -31L21 -3L12 11H-12Z',oxide,black,2.6);
  shape(c,'M-23 -25L-9 -17L0 -32L9 -17L23 -25L16 -9H-15Z',ochre,ink,1.3);
  shape(c,'M0 -28L4 -17L0 -7L-4 -17Z',heat,ink);
  shape(c,'M-21 -10L0 -5L21 -10L15 4L0 14L-15 4Z',iron,black,2);
  shape(c,'M-16 -6L0 -3L16 -6L12 2L0 8L-12 2Z',black,null);
  for (let i=-2;i<=2;i++) {
    const color=i===0 && b.phase<3 ? base : heat;
    box(c,i*5-1.43,-1-Math.abs(i),3,5,color,1);
  }
  if (sleep<1) glow(c,0,0,20+load*9,heat,(1-sleep)*.37);
  c.restore();
  reactor(c,b,t,pose);
  c.restore();
}

function attitude(b,t) {
  const f=progressOf(b), aim=b.state==='aim', live=b.state==='live';
  const wake=b.state==='wake', dead=b.state==='down';
  const turn=b.state==='turn' ? Math.sin(Math.PI*f) : 0;
  const open=b.state==='recover' || b.state==='stun';
  const off=open ? curve(f,0,.14)*(1-curve(f,.86,1)) : 0;
  const stagger=b.state==='stun' ? curve(f,0,.084)-curve(f,.084,.37) : 0;
  const fold=dead ? curve(f,.18,.76) : 0;
  const sleep=b.state==='idle' ? 1 : wake ? 1-curve(f,.09,.7) : fold;
  const drive=b.move==='lunge' && live ? curve(f,0,.14)-curve(f,.74,1) : 0;
  const load=aim ? curve(f,0,.91) : live ? 1-curve(f,.14,.71) : turn;
  const wind=aim ? curve(f,0,.63) : 0;
  const active=aim ? wind : live ? 1-curve(f,.73,1) : 0;
  const move=m=>b.move===m ? active : 0;
  const brace=b.move==='lunge' ? wind+(live ? 1-curve(f,0,.14) : 0) : 0;
  const leap=b.move==='slam' && aim ? curve(f,0,.42)-curve(f,.77,1) : 0;
  const smash=b.move==='slam' ? aim ? curve(f,.77,1) : live ? 1-curve(f,.2,.73) : 0 : 0;
  const crouch=b.move==='slam' && aim ? Math.sin(Math.min(1,f*3.7)*Math.PI) : 0;
  const shock=b.shock, look=b.look ?? b.dir;
  const dx=look*(16*drive-10*brace-6*shock-6*b.hurt/.16+fold*10-14*stagger);
  const spring=Math.sin(t*(b.phase===3 ? 4 : 2.6))*2.5;
  const dy=-72+sleep*41+(spring-12*turn+8*shock+12*crouch+off*13+drive*15+smash*11-19*stagger)*(1-sleep);
  const tilt=look*(.3*drive+.06*load-.18*brace+.29*fold-.24*b.hurt/.16-.33*stagger);
  const heat=sleep>.84 ? '#715747' : open ? glowBlue : load>.72 ? ivory : b.phase===3 ? '#ff6538' : amber;
  return {dx,dy,tilt,look,sleep,fold,off,drive,load,leap,smash,brace,turn,open,heat,stagger,
    jump:unit(b.lift/51),beam:move('beam'),rain:move('rain'),iris:move('iris')};
}

export function drawPrototype(c,b,t) {
  if (b.state==='down') t=b.age+b.elapsed;
  const f=progressOf(b), pose=attitude(b,t);
  const {dx,dy,sleep,fold,turn,load,heat}=pose;
  const y=floorY-b.lift;
  place(c,b.x,floorY);
  c.beginPath(); c.ellipse(0,-2,71-b.lift*.23,7.5,0,0,tau);
  c.fillStyle='#02071091'; c.fill();
  if (b.lift) ring(c,0,-3,49,5,amber+'8f',1.2);
  for (let i=0;i<b.trail.length;i+=2) {
    const q=b.trail[i];
    place(c,q.x-b.x,-51,0,b.dir,1);
    c.globalAlpha*=q.life*1.18;
    shape(c,'M-57 -45L-12 -37L9 -63L46 0L-48 23L-18 -7L-79 -4L-28 -19Z',flame,null);
    line(c,amber,2,-81,-28,2,-30);
    c.restore();
  }
  c.restore();
  place(c,b.x,y);
  if (b.phase>1 && fold<1) {
    const a=b.phase===3 ? 1 : .54;
    const r=73+18*load+turn*23;
    place(c,dx,dy);
    c.globalAlpha*=(1-fold)*a;
    glow(c,0,0,r*1.8,flame,.46+.2*load);
    dial(c,r,t*.33+b.phase,amber,5);
    for (let i=0;i<8;i++) {
      const a=i*tau/8-t*.44;
      ring(c,0,0,r+7,r+7,ivory,1.3,0,a,a+.48);
    }
    c.restore();
  }
  for (const s of sides) leg(c,s,pose,t);
  for (const s of sides) for (const up of [true,false]) {
    if (b.phase>=(up ? 2 : 3)) shell(c,b,t,pose,s,up);
  }
  for (const s of sides) arm(c,b,t,s,pose);
  torso(c,b,t,pose);
  for (const s of sides) for (const up of [true,false]) {
    if (b.phase<(up ? 2 : 3)) shell(c,b,t,pose,s,up);
  }
  if (turn || b.state==='wake' || b.state==='down') {
    const dead=b.state==='down';
    const pulse=dead ? curve(f,0,.47) : f;
    burstRing(c,dx,dy,pulse,dead ? 245 : 148,amber);
    if (dead && f>.22) burstRing(c,dx,dy,curve(f,.22,.7),170,ivory);
    if (dead && f<.58) {
      glow(c,dx,dy,132,ivory,.92*Math.sin(f/.58*Math.PI));
      for (let i=0;i<12;i++) {
        const a=i*tau/12;
        const l=(1-f/.58)*(i%2 ? 90 : 158);
        arcLight(c,dx,dy,dx+l*Math.cos(a),dy+l*Math.sin(a),i%2 ? amber : ivory,t,8);
      }
    }
    if (turn || dead) {
      for (let i=0;i<36;i++) {
        const a=i*tau/36;
        const dist=(112+Math.sin(i*782)*58)*Math.sqrt(f);
        const x=dx+dist*Math.cos(a), y=dy+dist*Math.sin(a)+f*f*110;
        if (y>1) continue;
        place(c,x,y,a+f*8);
        c.globalAlpha*=1-f;
        shape(c,'M-5 0L2 -3L5 3Z',i%2 ? heat : brass,ink,.67);
        c.restore();
      }
    }
  }
  if (sleep<1 && (pose.open || turn || b.state==='down')) {
    for (let i=0;i<16;i++) {
      const u=(t*1.34+(i*7%16)/16)%1;
      const s=i%2 ? 1 : -1;
      place(c,dx+s*(29+u*(28+i)+3*Math.sin(i)),dy-14-u*(37+2*i));
      c.globalAlpha*=(1-u)*.42*(1-sleep);
      disc(c,0,0,2+u*10,'#cadaac');
      c.restore();
    }
  }
  c.restore();
}
