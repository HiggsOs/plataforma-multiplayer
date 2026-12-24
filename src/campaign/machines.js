import { drawAnchor } from './witness.js';
import { drawPrototype } from './prototype.js';
import { ink, steel, brass, glowBlue, shape, line, disc, ring, box, glow, place, ease } from './paint.js';
import { phaseTime, barrel, guarded, open, extension, danger } from './stances.js';

const rust='#873b33', orange='#d75934', bone='#efd7ae', ember='#ff7b4a', pale='#ffefb9', red='#ff533b';
const shell='#435560', dark='#142733', seam='#789695', top='#f8a462', gold='#ffcb68';
const ramp=(f,a=0,b=1)=>ease(Math.min(1,Math.max(0,(f-a)/(b-a))));

function hub(c,x,y,r,color=brass,lamp=ink) {
  disc(c,x,y,r,steel,ink,1.35);
  disc(c,x,y,r*.76,color,ink,.65);
  ring(c,x,y,r*.62,r*.62,bone,.72,0,-2.8,-.91);
  disc(c,x,y,r*.38,lamp,ink,.7);
}

// Vástago telescópico. Los dos casquillos giran alrededor de sus ejes
// mientras la camisa exterior se desliza sobre el pistón.
function piston(c,x,y,dx,dy,width,color=rust) {
  const length=Math.hypot(dx-x,dy-y);
  place(c,x,y,Math.atan2(dy-y,dx-x));
  box(c,0,-width*.3,length,width*.6,seam,1.4,ink,1.2);
  line(c,bone,.84,0,-width*.14,length,-width*.14);
  const sleeve=length*.62;
  box(c,-2,-width*.5,sleeve+2,width,color,1.5,ink);
  line(c,bone,.69,0,-width*.29,sleeve-1,-width*.29);
  line(c,ink,.9,sleeve*.71,-width*.45,sleeve*.71,width*.45);
  c.restore();
}

// Las tres máquinas comparten la señal del visor y el puerto de servicio.
// Un núcleo abierto expulsa vapor y las dos tapas se separan.
function core(c,x,y,a,r=7) {
  const {light,vent,t,fold}=a;
  hub(c,x,y,r,fold ? rust : brass,vent ? glowBlue : light);
  for (const side of [-1,1]) {
    place(c,x+side*vent*3.6,y,0,side*r/7,r/7);
    shape(c,'M2 -6L4 -7L8 -3L8 3L4 7L2 6L5 2V-2Z',shell,ink,.9);
    line(c,seam,.65,4,-5,6,-3,6,2);
    c.restore();
  }
  if (vent) {
    glow(c,x,y,16,glowBlue,.56*vent);
    for (let i=0;i<3;i++) {
      const v=(t*2+i/3)%1;
      c.save();
      c.globalAlpha*=(1-v)*vent*.62;
      line(c,'#c7fff4',1.2,x-3-i*2-v*7,y-v*16,x-5-i*2-v*9,y-v*16-3);
      c.restore();
    }
  }
}

function pose(e,t) {
  const f=phaseTime(e), rest=open(e), down=e.state==='down';
  const aim=e.state==='aim', live=e.state==='live';
  const fold=down ? ramp(f,.08,.88) : 0;
  const dodge=e.state==='dodge' ? Math.sin(f*Math.PI) : 0;
  const vent=rest ? ramp(f,0,.16)*(1-ramp(f,.81,1)) : 0;
  const wind=aim ? ramp(f,0,.84) : 0;
  const strike=extension(e);
  const brace=guarded(e) ? (e.state==='guard' ? ramp(f,0,.4) : 1) : 0;
  const block=e.block>0 ? Math.sin(e.block/.19*Math.PI) : 0;
  const hit=e.hurt/.16;
  // El identificador de una patrulla interior también contiene el nombre de la sala.
  const breathe=Math.cos(t*3+e.home*.03)*.9*(1-fold);
  const walk=e.walk && !dodge && !live ? 1 : 0;
  const step=walk*Math.cos(e.stride), lift=walk*Math.sin(e.stride);
  const light=down ? '#753b2e' : rest ? glowBlue : aim || live ? pale : brace ? gold : red;
  return {f,t,fold,vent,wind,aim,live,strike,brace,block,dodge,step,lift,breathe,light,hit,
    dx:strike*4-dodge*4-block*3-hit*4, shell:hit>.59 ? pale : null};
}

function talon(c,x,y,side,a) {
  const rear=side<0;
  const footX=side*(13+a.step*7+a.brace*3+a.fold*6-a.dodge*6)+a.strike*3;
  const footY=Math.min(0,a.lift*side*7)-a.dodge*(rear ? 4 : 9);
  const kx=x+side*(15+a.fold*6)-a.dodge*9, ky=y+7-a.fold*9-a.strike*3;
  piston(c,x+side*3,y+3,kx,ky,7,rear ? rust : steel);
  piston(c,kx,ky,footX,footY-4,5,rear ? shell : steel);
  place(c,footX,footY,-side*a.dodge*.9,side,1);
  shape(c,'M-5 0L-5 -5L-2 -8L3 -7L8 -4L11 0Z',rear ? shell : steel);
  shape(c,'M1 -5L6 -5L12 0L5 -2Z',bone,ink,.77);
  c.restore();
  hub(c,kx,ky,3.9,rear ? brass : shell);
}

function pincer(c,x,y,angle,gap,light,near) {
  place(c,x,y,angle,near ? 1 : .76,near ? 1 : .76);
  place(c,0,0,-gap*.32);
  shape(c,'M-6 1L-2 -7L7 -12L16 -11Q24 -6 25 7L18 0L13 -2L6 0L3 5Z',near ? orange : rust,ink,1.6);
  shape(c,'M2 -9L7 -12L16 -11Q24 -5 25 7L20 1L16 -5L9 -8Z',near ? bone : brass,ink,.93);
  shape(c,'M8 -5L13 -6L19 -1L14 -1L13 2L9 0L7 2Z',steel,ink,.85);
  line(c,light,1.3,0,-5,6,-8,9,-8);
  c.restore();
  place(c,0,0,gap*.68);
  shape(c,'M-5 2L1 -2L6 2L9 1L12 4L21 3L15 9L6 10L-2 7Z',near ? brass : steel);
  shape(c,'M4 5L13 6L21 3L15 9L8 9Z',near ? bone : brass,ink,.83);
  c.restore();
  hub(c,0,0,5.4,near ? shell : steel,light);
  c.restore();
}

function garra(c,e,a) {
  const {f,t,fold,wind,vent,live,brace,strike,dodge,hit,step,breathe,light}=a;
  const coil=(e.retort ? 1 : .62)*wind;
  const y=-24+breathe+coil*6+vent*6+fold*12+2*dodge+step*step*1.4, x=a.dx-coil*4;
  talon(c,x,y,1,a);
  // La garra pequeña fija la defensa. La grande se recoge por encima
  // del visor y se abre en el punto más alto de la embestida.
  const spread=e.flank && (a.aim || live);
  const high=spread ? wind*15-9*strike : brace*9+strike*6;
  const arm=spread ? -18-strike*16 : 17;
  piston(c,x+2,y+4,x+arm,y-4-high,6,shell);
  place(c,x+arm,y-5-high,0,spread ? -1 : 1,1);
  pincer(c,0,0,spread ? -.75*wind+.32*strike : -.66*brace-.25+fold*.53,.3+strike*.23,light,false);
  c.restore();
  place(c,x,y,.31*strike+.32*vent-.19*wind-hit*.21+fold*.49);
  place(c,-10,-4,-.25*wind+.26*dodge-.14*breathe);
  shape(c,'M4 -7L-13 -16L-25 -16L-17 -11L-6 1L-20 -5L-14 3L-1 9Z',rust);
  shape(c,'M-22 -15L-12 -15L-4 -9L-14 -10Z',top,null);
  line(c,brass,1.15,-17,-4,-10,1,-5,2);
  c.restore();
  shape(c,'M-16 -12L-7 -17L12 -14L18 -6L11 8L-2 13L-15 5Z',dark,ink,1.9);
  shape(c,'M-8 -9L15 -13L18 -7L13 1L1 3L-6 -2Z',ink);
  shape(c,'M-18 -8L-11 -18L4 -22L15 -17L22 -10L7 -11L-2 -5L-6 0L-16 1Z',a.shell || orange,ink,1.48);
  shape(c,'M-15 -10L-11 -17L4 -21L14 -17L0 -16Z',top,null);
  line(c,bone,.9,-10,-17,4,-21,12,-18);
  shape(c,'M-12 -15L-17 -25L-7 -20L-1 -16L-7 -13Z',rust,ink,.9);
  line(c,ink,1,-4,-15,0,-13,9,-17);
  shape(c,'M-2 -5L6 -9L16 -9L13 -4L3 -2Z',light,null);
  if (e.hp) {
    glow(c,10,-6,a.aim ? 15 : 9,light,.65);
    line(c,'#fffbd2',1.45,9,-7,13,-7);
  }
  shape(c,'M1 3L13 0L10 8L7 5L5 9L1 7Z',brass,ink,1);
  c.restore();
  talon(c,x,y,-1,a);
  const ready=brace*(1-wind);
  const arc=live ? ramp(f,.03,.95) : 0;
  const wx=live ? 14+strike*23 : x+21-4*ready-14*wind+3*vent-7*fold;
  const wy=live ? -32+21*arc : y+6-8*ready-26*wind-2*vent-9*fold;
  const ex=live ? 13 : x+3-10*wind, ey=live ? -18+arc*8 : y+13-wind*13-fold*7;
  piston(c,x-9,y+5,ex,ey,7,orange);
  piston(c,ex,ey,wx,wy,5.6,shell);
  hub(c,ex,ey,3.6);
  const angle=live ? -.37+arc*.66 : -.04-1.08*ready-.67*wind-.06*vent-.13*fold;
  pincer(c,wx,wy,angle,live ? .69*(1-arc) : .41-.4*ready+.28*wind+.08*Math.sin(t*4)*(1-fold),light,true);
  core(c,x-10,y+4,a);
}

function runner(c,x,y,side,a,kick) {
  const {fold,brace,step,lift,dodge,vent}=a;
  const foot=side*(13+brace*7+step*5+fold*6-dodge*7)-dodge*6;
  const up=Math.min(0,lift*side*3);
  const knee=x+side*(16+brace*3+vent*4)+dodge*9, height=y+8+kick*4-fold*7;
  piston(c,x+3*side,y,knee,height,6,shell);
  piston(c,knee,height,foot,up-6,4.7,brass);
  hub(c,knee,height,3.6);
  place(c,foot,up,0,side,1);
  shape(c,'M-8 -2L-5 -6L-3 -9L5 -8L7 -5L13 -4L10 0H-8Z',steel);
  line(c,seam,1,-6,-4,6,-4,9,-3);
  box(c,-7,-3,17,2,fold ? dark : brass,1);
  if (brace) {
    place(c,6,-4,1.06*(1-brace)+dodge);
    shape(c,'M-2 -1L1 -6L6 -4L9 4L3 2Z',rust);
    line(c,bone,.85,2,-5,5,-3,8,3);
    c.restore();
  }
  c.restore();
}

function tirador(c,e,a) {
  const {f,t,fold,wind,vent,live,brace,dodge,hit,breathe,light}=a;
  const kick=e.kick/.15;
  const x=-kick*5-hit*3-dodge*6-a.block*3, y=-23+breathe+fold*11+dodge*5+vent*5+kick*2;
  runner(c,x,y,1,a,kick);
  // Dos cargadores verticales retroceden por separado. Al agotar el
  // último pulso se abren las tapas y el cañón baja para purgarse.
  place(c,x,y,-.16*hit+.35*fold+.13*vent-.14*dodge);
  for (let i=1;i>=0;i--) {
    const active=e.retort && (a.aim || live) ? 2-e.burst : a.aim ? 1 : 0;
    place(c,-21+i*8,-5-i*4-4*vent+(live && e.burst===i+1 ? 5*kick : 0),-.14-.23*vent);
    box(c,-4,-15,9,26,dark,3,ink,1.4);
    box(c,-4,-12,9,5,i ? brass : rust,1,ink);
    line(c,seam,.85,-2,-6,-2,6);
    box(c,0,-5,2,10,active>i ? pale : fold ? steel : orange,1);
    if (active>i) glow(c,0,0,9,ember,.72);
    c.restore();
  }
  shape(c,'M-16 -13L0 -18L14 -8L13 3L6 10L-12 11L-18 1Z',dark,ink,1.8);
  shape(c,'M-16 -13L-13 -19L-5 -21L6 -18L14 -9L-3 -7L-13 -1L-19 -4Z',a.shell || '#b96a3b');
  line(c,bone,1,-14,-15,-11,-18,-5,-20,4,-17);
  // Mira periscópica independiente del afuste.
  const {ux,uy}=barrel(e);
  const angle=(a.aim || live) ? (e.flank ? -.98*wind+.39*a.strike : Math.atan2(uy,Math.abs(ux))) : .12*vent-.07*dodge;
  place(c,3,-17+fold*5+kick*2,angle*.5+.22*vent);
  shape(c,'M-8 -2L-11 -12L-7 -12L-3 -4Z',steel);
  line(c,brass,.9,-9,-11,-6,-5);
  shape(c,'M-9 -4L-4 -8H8L13 -3V4L7 8L-6 7L-10 3Z',a.shell || orange,ink,1.35);
  line(c,top,1.37,-7,-4,-4,-6,7,-6);
  disc(c,6,0,7.2,shell,ink,1.4);
  disc(c,7,0,5.5,ink,brass,.86);
  disc(c,8,.5,3.8,light);
  if (e.hp) {
    disc(c,9,0,1.58,'#fffdf2');
    glow(c,9,0,10,light,.52);
  }
  c.restore();
  c.restore();
  runner(c,x,y,-1,a,kick);
  // El punto de giro y la dirección comparten la trayectoria de la bala.
  const aim=a.aim || live;
  const arm=aim ? -28 : -26+vent*4+fold*11+dodge*8+breathe;
  place(c,0,arm,aim ? angle : .14+.16*vent-.3*dodge-.16*fold);
  if (dodge) {
    glow(c,30,0,23*dodge,gold,.56);
    place(c,23,0,0,dodge,dodge);
    shape(c,'M-3 -4L23 0L-3 4L8 0Z',pale,ember,1);
    c.restore();
  }
  c.translate(-kick*7-(1-brace)*4,0);
  shape(c,'M-11 -4L4 -7L10 -4H23V5H9L5 8L-11 4Z',shell,ink,1.5);
  box(c,7,-3,16,6,dark,.8);
  line(c,bone,.78,9,-2,21,-2);
  line(c,light,1.24,9,1,24,1);
  box(c,19,-6,6,12,rust,1.3,ink);
  box(c,22,-5,3,10,light,1);
  const close=brace*(1-dodge*.5);
  for (const s of [-1,1]) {
    place(c,2,4*s,.36*s*vent,1,s);
    shape(c,'M-9 -3H7L11 2L9 5H0L-7 3Z',s>0 ? steel : brass);
    place(c,10+close*5,0,close*.69);
    shape(c,'M-5 2L-2 -1H7L11 4L8 9H-4L-7 6Z',s>0 ? rust : orange,ink,1.12);
    line(c,close>.65 ? gold : bone,1.26,7,1,9,4,7,7,1,7);
    line(c,ink,1.1,-3,3,2,3);
    c.restore(); c.restore();
  }
  if (a.aim) {
    glow(c,24,0,10+wind*13,ember,.64);
    disc(c,25,0,1.8+2*wind,pale);
    for (let i=0;i<2;i++) ring(c,25,0,3,9+f*4,gold,1,.08,t*7+i*Math.PI,t*7+i*Math.PI+2.1);
  }
  c.restore();
  core(c,x-10,y,a,6.5);
}

function tread(c,x,y,s,a) {
  const foot=s*(14+8*a.step+4*a.wind+6*a.fold+5*a.strike)-5*a.dodge;
  const up=Math.min(0,a.lift*8*s)-(s>0 ? 7 : 1)*a.dodge;
  const knee=x+s*(15+7*a.fold)-5*a.wind, h=y+13-8*a.fold;
  piston(c,x+s*6,y+3,knee,h,11,shell);
  piston(c,knee,h,foot,up-5,9,rust);
  place(c,foot,up,0,s,1);
  shape(c,'M-9 -6L-5 -10H5L12 -6L13 -1L9 0H-9Z',steel,ink,1.7);
  shape(c,'M-5 -9H4L10 -6L-7 -5Z',brass,ink,.9);
  for (let i=-5;i<9;i+=4) line(c,ink,1.16,i,-3,i,0);
  c.restore();
  hub(c,knee,h,5.3,brass);
}

function bulwark(c,x,y,a) {
  const {fold,vent,light,strike,wind}=a;
  const drop=Math.max(fold,vent);
  place(c,x,y,-.035+.12*wind+.12*strike+1.43*drop-.18*a.dodge);
  // Tres secciones de blindaje, unidas por la misma bisagra trasera.
  shape(c,'M-10 -24L-5 -29H8L14 -22V16L9 27H-6L-11 17Z',rust,ink,2.05);
  shape(c,'M-8 -21L-3 -26H7L12 -20V17L7 25H-4L-9 16Z',shell,ink,1.1);
  shape(c,'M-8 -19L-3 -26L6 -26L11 -20L5 -21L1 -17L-1 8L-6 16Z',seam,null);
  shape(c,'M-3 -10L2 -17L10 -17L12 -9V11L7 17H-2L-6 12Z',dark);
  for (let i=0;i<2;i++) {
    place(c,3,-5+i*9);
    shape(c,'M-6 -4L1 -4L5 0L1 4L-6 4L-2 0Z',i ? orange : brass,ink,.82);
    line(c,light,1.24,-3,-3,0,0,-3,3);
    c.restore();
  }
  for (const s of [-1,1]) {
    place(c,0,s*(18+wind*2-drop*5),0,1,s);
    shape(c,'M-10 -3L-5 -5L7 -3L13 -6L15 -2L12 7L7 10L-7 9L-10 5Z',brass,ink,1.23);
    shape(c,'M-7 -1L9 1L7 6H-6Z',rust,null);
    line(c,bone,1,-5,7,6,8,10,6);
    disc(c,-4,2.5,1.5,steel,ink,.64);
    c.restore();
  }
  line(c,light,2.1,13,-17,14,13);
  if (strike || wind) glow(c,14,0,15,ember,.6*(strike+wind));
  c.restore();
}

function custodio(c,e,a) {
  const {fold,wind,vent,strike,dodge,breathe,light,step}=a;
  const y=-32+breathe+wind*3+vent*6+fold*16+step*step*1.4;
  const x=a.dx-6*wind-4*vent, drop=Math.max(vent,fold);
  tread(c,x,y,1,a);
  place(c,x,y,-.16*wind+.23*strike-.15*a.hit+.32*fold+.29*vent);
  // Contrapeso estriado y dos respiraderos sobre la placa dorsal.
  for (const i of [-1,1]) {
    place(c,-10+i*7,-16-wind*3,.18*i-.12);
    shape(c,'M-6 4L-5 -10L-1 -17L5 -12L4 4Z',rust,ink,1.4);
    shape(c,'M-3 -9L-1 -15L4 -11L2 -4Z',brass,null);
    line(c,light,1.2,-1,-11,0,-8);
    c.restore();
  }
  shape(c,'M-25 -13L-15 -23H1L18 -12L19 9L7 16H-12L-24 6Z',dark,ink,2.1);
  shape(c,'M-24 -12L-14 -21H5L14 -16L21 -8L3 -10L-4 -5L-23 0Z',a.shell || shell);
  shape(c,'M-20 -14L-13 -20H4L11 -16L-7 -15L-17 -9Z',seam,null);
  line(c,bone,.8,-15,-18,-12,-20,3,-20);
  shape(c,'M-3 -14L1 -22L10 -23L16 -18L17 -13L7 -14L2 -10Z',brass);
  shape(c,'M-1 -7L4 -11H19L14 1L4 4Z',ink);
  box(c,3,-9,14,5.5,light,2.2);
  if (e.hp) {
    line(c,'#fff9c7',2,9,-7,13,-7);
    glow(c,11,-7,16,light,.43);
  }
  shape(c,'M2 2H15L12 9L5 11Z',brass);
  for (let i=5;i<=11;i+=3) line(c,ink,1.45,i,4,i-.5,8);
  shape(c,'M-28 -9L-17 -14L-9 -8L-12 6L-20 9L-28 5Z',a.shell || rust);
  line(c,top,1.1,-26,-8,-18,-12,-13,-9);
  for (let j=0;j<3;j++) line(c,dark,1.7,-25,-4+j*3,-19,-5+j*3);
  c.restore();
  tread(c,x,y,-1,a);
  const thrust=strike*(e.flank ? 3 : e.retort ? 29 : 8);
  const set=e.state==='guard' ? a.brace : 0;
  const sx=24+thrust-4*a.block-3*wind+6*drop+4*set;
  const sy=-30+fold*15+vent*14+(e.flank ? -15*wind+5*strike : 0);
  for (const side of [-1,1]) piston(c,x-8,y+side*5+5,sx,sy+side*6,7,side<0 ? brass : shell);
  core(c,x-11,y+3,a,9.2);
  bulwark(c,sx,sy,a);
}

function sentry(c,e,t) {
  const a=pose(e,t);
  const y=e.y-(e.lift || 0);
  place(c,e.x,e.y,0,e.dir,1);
  c.fillStyle='#04141dac';
  c.beginPath();
  c.ellipse(0,0,(e.w*.67+5)*(1-.34*a.dodge),3.6,0,0,Math.PI*2);
  c.fill();
  c.translate(0,y-e.y);
  if (e.kind==='watch') garra(c,e,a);
  else if (e.kind==='gun') tirador(c,e,a);
  else custodio(c,e,a);
  c.restore();
}
export function drawEnemy(c,e,t,bar=true) {
  if (e.kind==='dummy') return calibration(c,e,t);
  if (e.kind==='pin') drawAnchor(c,e,t);
  else if (e.kind==='boss') drawPrototype(c,e,t);
  else sentry(c,e,t);
  if (!e.hp) {
    if (e.elapsed < 2.2) {
      place(c,e.x,e.y-12);
      for (let i=0;i<5;i++) {
        const f=(e.elapsed*.73+i*.2)%1;
        c.globalAlpha=(1-f)*.26*Math.max(0,1-e.elapsed/2.2);
        disc(c,-f*11+Math.sin(i*42)*7,-f*45,3+f*8,'#aac6bb');
      }
      c.restore();
    }
    return;
  }
  if (bar && e.kind!=='boss' && e.kind!=='pin' && e.hp<e.max) {
    const y=e.y-e.h-(e.lift || 0)-(danger(e) ? 16 : 12);
    box(c,e.x-14,y,28,3.5,ink,1);
    box(c,e.x-13,y+1,26*e.hp/e.max,1.5,ember,.7);
  }
}

// Banco de pruebas suspendido. El blanco oscila sobre un carro que
// regresa a su centro cuando se deja de golpear.
function calibration(c,e,t) {
  const f=e.hurt/.16, u=1-f;
  const sway=Math.sin(t*2.7)*.047+Math.sin(u*Math.PI)*.44*(-e.dir);
  const shift=Math.cos(t*3)*1.5;
  place(c,e.x,e.y);
  box(c,-18,-4,36,5,ink,1.8);
  box(c,-14,-6,28,4,steel,1.5,ink);
  for (const x of [-10,10]) {
    disc(c,x,-3,3,brass,ink);
    disc(c,x,-3,1,dark);
  }
  lightPillar(c,shift);
  place(c,0,-10+shift,sway);
  piston(c,0,0,0,-22,8,brass);
  hub(c,0,0,4.7);
  place(c,0,-23);
  for (let i=0;i<6;i++) {
    place(c,0,0,Math.PI*i/3+.13);
    shape(c,'M-10 -20L-6 -25L6 -25L10 -20L8 -13H-8Z',i%2 ? shell : steel,ink,1.45);
    line(c,'#bf946a',1,-6,-22,6,-22);
    box(c,-3,-26,6,2,f>.3 ? pale : glowBlue,.8);
    c.restore();
  }
  disc(c,0,0,21,ink,brass,1.2);
  disc(c,0,0,18,'#394a53',ink);
  ring(c,0,0,16,16,'#ffe8ba',1,0,-2.8,-.21);
  disc(c,0,0,13.3,'#102734',ink,1.5);
  ring(c,0,0,10.5,10.5,f>.5 ? bone : glowBlue,1.25);
  for (let i=0;i<4;i++) {
    place(c,0,0,Math.PI*.5*i+t*.5);
    line(c,bone,1.5,8,0,14,0);
    c.restore();
  }
  disc(c,0,0,6.8,f ? pale : brass,ink,1.1);
  disc(c,e.dir*1.5,0,3.4,ink);
  disc(c,e.dir*1.5,-1,1.6,f ? pale : glowBlue);
  if (f) glow(c,0,0,32,pale,.49*f);
  c.restore(); c.restore(); c.restore();
}

function lightPillar(c,shift) {
  glow(c,0,-8,16,glowBlue,.28);
  ring(c,0,-8+shift,10,2.3,glowBlue,1.3);
}
