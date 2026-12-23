import { T } from '../game/tiles.js';
import { has } from './districts.js';
import { ink, steel, brass, glowBlue, shape, line, disc, ring, box, glow, cable, place } from './paint.js';

const gold='#ffce86', white='#fff5ce', aqua=glowBlue, dark='#05131d';
const unit=v=>Math.max(0,Math.min(1,v));

function tree(c,t) {
  glow(c,0,-88,191,'#4bddad',.19);
  shape(c,'M-36 0Q-5 -12 -20 -54L-32 -71L-90 -97L-50 -93L-29 -84L-47 -125L-15 -93L-8 -73L2 -64L12 -96L6 -144L23 -109L41 -130L22 -92L19 -72L53 -96L103 -103L63 -85L22 -53Q3 -12 39 0Z','#142e2e',dark,3);
  line(c,'#775946',3,22,-4,9,-13,5,-28,9,-51,30,-73,49,-85);
  line(c,'#567358',2,-22,-6,-10,-17,-10,-47,-21,-69,-47,-85);
  line(c,'#59745a',1.8,-4,-43,7,-67,16,-96);
  for (let i=0;i<14;i++) {
    const a=i*2.4;
    const x=100*Math.cos(a),y=-95+32*Math.sin(a)-18*Math.sin(a)*Math.sin(a);
    place(c,x,y,Math.cos(t*1.2+i)*.07,.83,.83);
    const color=i%3===1 ? '#265b49' : i%3===2 ? '#1a483f' : '#28635a';
    shape(c,'M-47 6Q-46 -12 -27 -13Q-22 -32 5 -23Q23 -36 34 -11Q47 -6 46 10Q35 24 14 16Q6 32 -15 18Q-36 22 -47 6Z',color,null);
    for (let j=0;j<15;j++) {
      const xx=Math.cos(j*21)*38, yy=Math.sin(j*4.7)*22;
      place(c,xx,yy,j*1.4+.15*Math.sin(t+j));
      shape(c,'M0 0Q-4 -12 4 -14Q7 -4 0 0Z',j%5 ? '#4d8569' : '#94c587',null);
      c.restore();
    }
    const len=23+Math.cos(i*12.5)*28+i*2;
    const dx=Math.sin(t+i)*6;
    cable(c,2,8,dx,len,7,'#39836b',1);
    disc(c,dx,len,2.5,i%3 ? '#eeeb8f' : aqua);
    glow(c,dx,len,16,i%3 ? '#e0ff9f' : aqua,.55);
    c.restore();
  }
  box(c,1,-41,11,14,brass,1,ink);
  line(c,white,.8,3,-38,10,-38);
  for (let i=0;i<30;i++) {
    const x=130*Math.cos(i*72+t*.12);
    const y=-176+((i*.167+t*.052)%1)*172;
    disc(c,x,y,.6+i%3*.4,'#dcffb9');
    if (i%5===1) glow(c,x,y,9,aqua,.51);
  }
}

// El animal está al otro lado del cristal. Los anillos de la cola,
// las dos aletas y las placas ventrales tienen distinta fase de batido.
function whale(c,t) {
  const flap=Math.sin(t*2.4);
  glow(c,12,0,202,'#66fbea',.19);
  place(c,14,7,-.34+.27*flap);
  shape(c,'M12 0Q-23 48 -93 41L-18 -15Z','#194555','#0d2c3a',3);
  c.restore();
  let x=-44,y=0;
  for (let i=0;i<10;i++) {
    const r=32-i*2.8,a=Math.sin(t*2.4-i*.22)*i*.041;
    place(c,x,y,a);
    shape(c,'M-26 -5L-6 -7Q2 -2 0 8L-19 10Z',dark);
    box(c,-23,-r,30,r*2,'#29636c',r*.68,'#113540',2);
    ring(c,-15,0,5,Math.max(3,r-2),i%3===0 ? aqua : '#488e90',1.2);
    c.restore();
    x-=16*Math.cos(a); y-=16*Math.sin(a);
  }
  place(c,x,y,-.35*flap);
  shape(c,'M3 1Q-14 -19 -40 -46Q-46 -27 -27 -4Q-65 2 -76 25Q-43 28 3 7Z','#24626c',dark,2);
  line(c,aqua,1,-4,1,-26,-5,-64,18);
  c.restore();
  shape(c,'M-78 -18Q-44 -45 3 -45L28 -58Q30 -47 22 -43Q118 -51 133 -13Q135 8 116 19Q54 58 -23 41L-80 21Z','#1e505e','#0c2c37',2);
  shape(c,'M-77 -22Q-24 -62 99 -38L122 -23Q66 -31 47 -21L24 -2L-20 -10L-37 -3Z','#347881','#0c3944',1.5);
  shape(c,'M33 16Q69 27 131 1Q71 56 5 40L-65 15Z','#5e9892','#123d4b',1.5);
  for (let i=0;i<7;i++) {
    const dx=i*12;
    line(c,'#1b5763',1.3,31+dx,19-i*.7,25+dx,37-i*i*.58);
  }
  for (const dx of [-51,-22,9,40,71]) {
    line(c,'#14444e',2,dx,-40,dx-4,-29,dx,-15);
    disc(c,dx-2,-24,2.5,'#9bfff3');
    glow(c,dx-2,-24,12,aqua,.39);
  }
  ring(c,84,-1,10,9,'#10333f',3);
  disc(c,84,-1,6,'#ffe09d');
  glow(c,84,-1,26,gold,.74);
  place(c,4,5,-.16+.19*flap);
  shape(c,'M6 3Q-26 69 -104 70Q-65 54 -42 17Q-24 -10 6 3Z','#347580',dark,2.4);
  line(c,aqua,1.4,-3,5,-29,36,-76,61);
  for (let i=0;i<4;i++) line(c,'#155161',2,-22-i*11,22+i*11,-35-i*11,21+i*10);
  c.restore();
}

export function memoryBackdrop(c,w) {
  if (w.room==='garden' && has(w.progress,'seed')) {
    place(c,46*T,6*T); tree(c,w.fxTime); c.restore();
  }
  if (w.room==='pumps') {
    const dt=w.t-(w.local.activated.whale ?? -100);
    if (dt<14) {
      const x=11*T-435+92*dt;
      place(c,x,32+19*Math.sin(dt*1.53),Math.sin(dt*1.3)*.09,.93,.93);
      whale(c,dt);
      c.restore();
    } else {
      // A veces se distingue un lomo en la distancia antes de llamar.
      place(c,(w.fxTime*33)%2450-160,48+Math.sin(w.fxTime)*22,0,.57,.57);
      c.globalAlpha=.23; whale(c,w.fxTime*.6); c.restore();
    }
  }
}

function bell(c,w,dt) {
  const t=w.fxTime, on=has(w.progress,'chime');
  for (const s of [-1,1]) line(c,dark,5,s*24,0,s*20,-73);
  box(c,-31,-74,62,7,brass,1,dark,2);
  line(c,gold,1,-22,-72,22,-72);
  place(c,0,-68,Math.cos(t*2)*.03+Math.sin(dt*12)*Math.exp(-dt*2.3)*.55);
  line(c,ink,2,0,6,0,47);
  disc(c,0,48,4,gold,dark);
  shape(c,'M-18 39Q-11 35 -11 17Q0 -4 11 17Q11 35 18 39V42H-18Z',brass,dark,2);
  line(c,white,1.4,-14,38,14,38);
  line(c,ink,1,-11,31,11,31);
  disc(c,0,23,3,on ? aqua : gold,ink);
  c.restore();
  for (let i=0;i<4;i++) disc(c,-12+i*8,-7,2,on || i<w.local.note ? aqua : steel,ink);
  const reply=w.t-(w.local.activated.chime ?? -100)-.55;
  if (reply>0 && reply<2.6) {
    const r=unit(reply*.44);
    c.globalAlpha=1-r;
    for (let i=0;i<5;i++) {
      place(c,45+i*28,-98+Math.sin(t*2+i)*7);
      ring(c,0,0,4+16*r,10+16*r,i===4 ? gold : aqua,1.3);
      glow(c,0,0,18,aqua,.6);
      c.restore();
    }
  }
}

export function memoryItem(c,w,d,dt) {
  const t=w.fxTime;
  switch (d.id) {
    case 'bell': return bell(c,w,dt);
    case 'seed': case 'tree': {
      box(c,-20,-11,40,11,'#735345',2,ink);
      box(c,-23,-15,46,6,brass,2,dark);
      if (d.id==='tree' && has(w.progress,'seed')) break;
      place(c,0,-15,0,1,has(w.progress,'seed') ? 1 : .42);
      const living=has(w.progress,'seed');
      line(c,living ? aqua : '#79957a',1.7,0,0,2,-11,-2,-24);
      shape(c,'M2 -9Q23 -8 16 -23Q6 -22 2 -9Z',living ? '#90e485' : '#698365');
      shape(c,'M-2 -21Q-18 -24 -13 -35Q-3 -34 -2 -21Z',living ? '#aff3a3' : '#647356');
      if (living) glow(c,1,-21,26,aqua,.27);
      c.restore();
      break;
    }
    case 'arcade': return blackBox(c,w);
    case 'ticket':
      box(c,-13,-42,26,43,steel,3,dark,2);
      box(c,-16,-50,32,17,'#776251',3,ink,2);
      box(c,-10,-44,20,5,ink,1);
      place(c,0,-38,Math.sin(t*.9)*.06);
      box(c,-6,-2,12,18,white,1,ink);
      for (const y of [2,5,11]) line(c,steel,1,-4,y,3,y);
      if (has(w.progress,'ticket')) disc(c,2,8,2,dark);
      c.restore();
      break;
    case 'cup':
      for (const x of [-49,38]) line(c,ink,6,x,0,x,-35);
      for (const y of [-32,-22,-12]) box(c,-53,y,100,7,'#94513a',1,ink);
      line(c,steel,4,-72,0,-72,-21);
      box(c,-88,-23,32,5,brass,1,ink);
      ring(c,-66,-29,4,4,white,2);
      box(c,-78,-35,12,12,white,2,ink);
      box(c,-77,-31,10,3,'#df8659');
      if (dt<11 || w.progress.k17!=='left') for (let i=0;i<3;i++) {
        const f=(t*.5+i/3)%1;
        cable(c,-72,-36-f*21,-68+Math.sin(t*4+i)*2,-41-f*21,7,'#fffad4aa',1);
      }
      if (dt<12) {
        glow(c,-71,-36,25,gold,.28);
        for (let i=0;i<5;i++) {
          const x=-339+52*i,y=-111-17*Math.sin(i+t*.7);
          glow(c,x,y,15,gold,.3);
          line(c,i===4 ? gold : white,1.1,x-6,y,x-3,y-1,x,y+1,x+4,y-2,x+7,y-2);
        }
      }
      break;
  }
}

// La recreativa usa un mando de un solo botón. El marcador pertenece a la
// máquina y el resto del puerto sigue en marcha.
function blackBox(c,w) {
  const g=w.local.game;
  shape(c,'M-21 0V-14L-25 -24L-20 -32L-22 -63H22L20 -32L25 -24L21 -14V0Z','#924432',dark,2);
  box(c,-23,-70,46,12,steel,2,ink);
  c.fillStyle=gold;
  c.font='900 8px monospace';
  c.textAlign='center';
  c.fillText('PMAKER',0,-61);
  box(c,-19,-57,38,27,dark,3,ink);
  line(c,'#93be9f',1,-16,-36,16,-36);
  const x=g ? g.x-9 : (w.t*.65%1)*-29+14;
  const y=g ? g.h : Math.max(0,Math.cos((x+9)*.3)*9);
  if (x<14) shapeAt(c,x,-36);
  box(c,-11,-40-y,4,4,g?.over ? '#ff7863' : gold);
  box(c,-9,-39-y,1,1,dark);
  if (g) {
    c.font='600 6px monospace';
    c.fillStyle=aqua;
    c.fillText(String(g.score).padStart(2,'0'),10,-49);
  }
  glow(c,0,-40,24,'#65fff7',.13);
  box(c,-23,-26,46,5,'#db8f60',2,ink);
  line(c,dark,2,-9,-26,-10,-32);
  disc(c,-10,-32,2,'#e65639');
  for (const u of [7,13]) disc(c,u,-27,2,u===7 ? gold : aqua);
  box(c,-6,-17,12,12,ink,2);
  line(c,brass,1.7,-2,-12,2,-12);
}

function shapeAt(c,x,y) {
  place(c,x,y);
  shape(c,'M-2 0L0 -4L2 0Z',aqua,null);
  c.restore();
}

// El visor de la recreativa queda por encima del personaje. Usa exactamente
// las mismas coordenadas del salto y del obstáculo que su pantalla física.
export function cabinetHUD(c,w,key) {
  const {game:g}=w.local;
  const {vw,vh}=w.camera, compact=vh<480;
  const z=Math.min((vw-34)/300,compact ? .69 : 1,vh*.4/205);
  place(c,vw*.5,compact ? vh*.21 : Math.max(80,vh*.14),0,z,z);
  box(c,-150,-32,300,205,'#071927f5',11,'#af714e',3);
  box(c,-141,-24,282,187,dark,7,'#4f696c',1.4);
  c.font='bold 13px monospace';
  c.textAlign='center';
  c.fillStyle=gold;
  c.fillText('P M A K E R',-84,-3);
  c.fillStyle=aqua;
  c.fillText(String(g.score).padStart(3,'0')+'   /   '+String(w.progress.record || 0).padStart(3,'0'),80,-3);
  place(c,-68,125,0,6.9,6.9);
  c.beginPath();c.rect(-9,-17.5,38,18);c.clip();
  for (let i=0;i<44;i++) {
    const x=((i*.618+w.fxTime*.07)%1)*38-9,y=-((i*.76)%1)*18;
    box(c,x,y,.32,.32,'#819b93');
  }
  line(c,aqua,.42,-10,0,31,0);
  if (g.x<29) shapeAt(c,g.x,0);
  place(c,0,-g.h-2,-g.h*.047);
  box(c,-2,-2,4,4,g.over ? '#da5549' : gold,.25,ink,.3);
  for (const u of [0,1.1]) box(c,u,-.8,.57,1.2,dark);
  c.restore();
  c.restore();
  c.fillStyle=white;
  c.font='bold 15px system-ui';
  c.fillText(key+'   '+(g.over ? 'Otra partida' : 'Saltar'),0,150);
  c.restore();
}
