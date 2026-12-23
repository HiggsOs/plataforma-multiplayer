import { crew } from './route.js';
import { heights, pose } from './motion.js';

const ink = '#161825', joint = '#3c3943', metal = '#847274', dark = '#494354';
const white = '#fff1d1', ceramic = '#eac79e', shade = '#a38070', gold = '#d99652', core = '#70ffff';
const suits = [
  ['#e44532','#812832','#ff8660'],
  ['#237acf','#20366d','#74c9fc'],
  ['#82a253','#3f5343','#c7d578'],
  ['#b58cdf','#604580','#f8c1fc'],
];
const shapes = new Map();

// Las curvas de cada pieza permanecen rígidas en su espacio local.
// Se reutilizan también en la vista de movimientos de la selección.
export function drawAndroid(ctx, x, y, height, index, m, t, flags={}) {
  const { legs, arms, hips, lean, air, run, wind, breathe, kick, glide, dash, rise,
    pull, drive, guard, hurt, fallen, use, move, shift, cast } = pose(m,index,t,flags);
  const power=move?.weight ?? 0;
  const tool=angle=>angle+(move ? (move.tool-angle)*power : 0);
  const [accent, low, highlight] = suits[index];
  const eyes = crew[index].eyes;
  const width = [1.12,.9,1.05,.81][index];
  const scale = height/[201,202,188,210][index];
  const path = (fill, d, line=1.85, stroke=ink) => {
    if (!shapes.has(d)) shapes.set(d,new Path2D(d));
    const shape = shapes.get(d);
    if (fill) { ctx.fillStyle=fill; ctx.fill(shape); }
    if (line) { ctx.lineWidth=line; ctx.strokeStyle=stroke; ctx.stroke(shape); }
  };
  const dot = (x,y,r,color,outline=0) => {
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fillStyle=color; ctx.fill();
    if (outline) { ctx.strokeStyle=ink; ctx.lineWidth=outline; ctx.stroke(); }
  };
  const at = (x,y,rotation,draw) => {
    ctx.save(); ctx.translate(x,y); ctx.rotate(rotation); draw(); ctx.restore();
  };
  function leg(l,near) {
    const light = near ? ceramic : '#98857d', mid = near ? shade : '#60545b';
    at(l.hipX,l.hipY,l.thigh,() => {
      ctx.scale(width,1);
      path(joint,'M-11 0 Q-22 12 -10 44 L8 48 L15 14 L9 1Z');
      path(light,'M-12 8 L4 3 L14 9 L15 25 L9 41 L-8 39 L-15 23Z');
      path(mid,'M-13 10 L-6 14 L-4 35 L8 40 L-8 39 L-15 23Z',0);
      path(null,'M-11 20 L-4 23 L-2 31 M-8 38 L6 34 L13 36',1);
      path(near ? white : metal,'M8 6 L14 10 L14 25 L9 28Z',0);
      dot(-6,16,1.45,ink);
    });
    at(l.kneeX,l.kneeY,l.shin,() => {
      ctx.scale(width,1);
      path(joint,'M-9 -3 L9 -3 L6 50 H-6 L-12 20Z');
      path(light,'M-10 6 L10 4 L12 20 L7 38 L-6 40 L-13 24Z');
      path(mid,'M-11 7 L-6 9 L-3 24 L-4 36 L5 39 L-6 40 L-13 24Z',0);
      path(near ? white : metal,'M5 8 L10 6 L11 19 L6 29Z',0);
      path(near ? accent : low,'M-7 -7 L4 -10 L11 -6 L8 8 L1 13 L-7 9Z');
      path(low,'M-6 -5 L-1 -5 L1 11 L-6 8Z',0);
      dot(-6,0,4,joint,1.4); dot(-6,0,1.8,metal);
      path(mid,'M-7 35 L5 34 L9 38 L7 45 L-9 44Z');
      path(null,'M-7 21 L-4 25 L-4 31 M-7 39 L2 38',1);
    });
    at(l.ankleX,l.ankleY,l.tilt,() => {
      ctx.scale(width,1);
      path(joint,'M-10 -5 L5 -7 L11 -1 L19 3 L21 10 H-11Z');
      path(light,'M-6 -6 L3 -9 L13 -3 L17 4 L0 5 L-7 2Z');
      path(near ? accent : low,'M11 -2 L18 0 L21 6 L9 6Z',1.4);
      path(ink,'M-11 5 L21 6 V10 H-11Z',0);
      dot(-5,-2,3.4,metal,1.5);
    });
  }

  function head() {
    ctx.scale(1.17,1.17);
    if (index === 1 || index === 3) {
      path(accent,'M-15 4 L-44 -14 L-24 -14 L-10 -6Z');
      path(white,'M-33 -13 L-24 -14 L-10 -6 L-13 0Z',1);
      path(low,'M-15 8 L-35 1 L-20 -3 L-12 0Z');
      path(accent,'M-11 -4 L-24 -32 L-10 -22 L-5 -8Z');
    }
    if (index === 0) {
      path(low,'M-9 0 L-22 -23 L-17 -21 L-16 -35 L-5 -21 L-2 -3Z');
      path(accent,'M-14 -28 L-7 -16 L-11 -6Z',0);
    }
    path(ceramic,'M-20 -9 L-12 -18 L7 -18 Q16 -17 22 -4 L20 11 L12 19 L-3 20 L-18 10Z',2.6);
    path(shade,'M-20 -9 L-12 -15 L-3 -4 L-4 14 L3 19 L-4 19 L-18 10Z',0);
    path(white,'M-11 -16 L7 -17 Q16 -15 20 -6 L3 -8Z',0);
    path(null,'M-11 -16 L-2 -6 L-4 11 M-6 -17 L-1 -14 M10 -15 L16 -8',1.15);
    path(ink,'M-2 -4 Q7 -7 21 -4 L20 10 L13 16 L3 15 L-3 10Z',2.4);
    path('#323241','M-1 -3 L14 -5 L3 2 L-2 7Z',0);
    path(metal,'M-17 -6 L-10 -7 L-7 5 L-10 12 L-18 9Z');
    dot(-15,3,7.5,low,1.7); dot(-15,3,5.4,index === 1 ? core : ceramic,1.4);
    dot(-15,3,3.5,index === 1 ? '#2a7188' : shade);
    dot(-5,-8,1,ink); dot(11,-11,1,ink);
    const blink = (t+index*1.1)%4.2;
    at(0,5,0,() => {
      ctx.scale(1,!power && blink>3.99 && blink<4.11 || fallen>.65 ? .18 : 1-.58*hurt-.25*drive);
      ctx.shadowColor=eyes; ctx.shadowBlur=height*.045;
      path(null,'M5 -4 L4 4 M15 -4 L14 4',4.3,fallen>.65 ? metal : eyes);
    });
  }

  function body() {
    ctx.scale(width,1);
    if (index === 2) {
      path(joint,'M-50 -59 L-48 -74 H-21 L-17 -54Z');
      path(low,'M-57 -60 L-46 -67 L-14 -65 L-12 -12 L-50 -7 L-58 -16Z',2.8);
      path(accent,'M-54 -55 L-31 -57 L-31 -21 L-49 -19 L-55 -27Z');
      path(gold,'M-54 -39 L-32 -44 L-32 -35 L-54 -30Z',1);
      path(metal,'M-47 -65 H-43 L-39 -9 H-46Z');
      dot(-49,-17,10,ink); dot(-49,-17,7.7,gold); dot(-49,-17,5,joint);
      at(-50,-64,-cast*1.45,()=>{
        path(metal,'M-3 -9L26 -7L28 -3L23 1L-4 1Z');
        path(flags.turret ? ink : eyes,'M2 -6L21 -5L18 -2H2Z',0);
      });
    }
    path(joint,'M-18 7 L-23 -31 L-25 -58 L-8 -67 L15 -63 L25 -48 L18 -22 L16 4Z',2.8);
    path(shade,'M-16 -38 L17 -37 L16 -15 L8 -8 L-11 -14Z');
    path(ceramic,'M-4 -34 L17 -34 L13 -15 L4 -12 L-3 -16Z');
    path(null,'M-3 -22 L14 -22 M6 -32 L6 -26',1.2);
    path(ceramic,'M-22 -57 L-4 -63 L16 -60 L26 -46 L19 -33 L3 -30 L-16 -36 L-24 -46Z',2.4);
    path(shade,'M-21 -56 L-10 -50 L-8 -41 L5 -31 L-15 -37 L-23 -46Z',0);
    path(white,'M-6 -56 L16 -56 L24 -46 L12 -44Z',0);
    path(joint,'M3 -55 L13 -55 L16 -42 L12 -35 L5 -36 L2 -44Z',1.3);
    path(core,'M6 -51 H11 L13 -43 L10 -39 H7Z',0);
    dot(-10,-40,1.7,ink);
    path(joint,'M-19 -12 L18 -10 L19 6 L8 15 L-12 12 L-22 4Z');
    path(index === 3 ? accent : shade,'M-21 -12 L-5 -9 L-7 6 L-25 17 L-28 11Z');
    path(metal,'M-20 -11 L18 -9 L19 -2 L-20 -3Z');
    path(ceramic,'M1 -11 L12 -11 L13 0 L0 0Z',1.2); path(dark,'M3 -9 H10 V-3 H3Z',0);
    if (index===2) path('#93603b','M-17 -14 L-5 -14 L-6 3 L-18 2Z');
    path(low,'M-27 -68 L0 -70 L20 -64 L24 -55 L15 -44 L-2 -51 L-26 -58Z');
    path(accent,'M-25 -69 Q-1 -60 19 -65 L22 -60 L14 -50 L-4 -55 L-27 -63Z');
    path(highlight,'M-23 -68 Q-2 -60 16 -63 Q7 -58 -3 -60Z',0);
    if(index===3) dot(7,-57,5,gold,1.5);
  }

  function shield() {
    path(low,'M-18 -51 L-12 -59 L9 -54 L21 -32 L15 22 L-4 64 L-13 42 L-20 0Z',3);
    path(ceramic,'M-13 -59 L-3 -51 L6 -57 L20 -40 L17 14 L-3 61 L-13 22 L-17 -36Z',2.2);
    path(shade,'M-13 -56 L-6 -38 L-5 30 L-3 57 L-12 22 L-16 -35Z',0);
    path(white,'M-1 -49 L6 -55 L17 -40 L12 -8Z',0);
    path(accent,'M-14 -18 L-6 -14 L8 -36 L18 -24 L16 13 L-2 46 L-6 15 L-14 4Z');
    path(low,'M-13 -15 L1 -3 L-2 40 L-6 14 L-13 4Z',0);
    path(ink,'M1 -5 L8 -18 L12 -3 L5 15Z');
    path(core,'M4 -4 L8 -12 L9 -3 L6 8Z',0);
    path(null,'M-14 -33 L-6 -23 L-5 -18 M-10 24 L-5 28',1);
    dot(-9,-44,2,ink); dot(-8,18,1.6,ink);
    if (cast) for (const dir of [-1,1]) {
      at(7,dir*26,dir*cast*.32,()=>{
        ctx.scale(cast,dir*cast);
        path(low,'M-8 -9L9 -17L19 16L7 56L-5 24Z',2.5);
        path(gold,'M4 -6L11 -9L14 16L6 39L1 14Z');
        path(white,'M6 -3L12 12L6 30Z',0);
      });
    }
  }

  function arm(i) {
    const near = i===0, a = arms[i];
    const light = near ? ceramic : '#b59886';
    at((near ? -18 : 15)*width,-52,a.angle,() => {
      ctx.scale(width,1);
      path(joint,'M-9 -4 H10 L8 34 L-7 37 L-11 8Z');
      path(light,'M-10 4 L7 3 L9 19 L5 30 L-5 31 L-10 22Z');
      path(shade,'M-9 8 L-4 15 L-4 28 L-9 22Z',0);
      path(accent,'M-16 9 Q-15 -16 2 -14 Q13 -12 13 5 L3 12 L-7 10Z',2.3);
      path(low,'M-15 8 L-9 -4 L-5 3 L8 7 L3 11Z',0);
      path(highlight,'M-6 -10 Q5 -16 10 -5 L3 -8Z',0);
      dot(-9,5,1.4,ink);
      at(0,34,a.elbow,() => {
        dot(0,0,8.5,joint,2);
        path(light,'M-10 5 L-2 1 L9 5 L7 28 L-5 31 L-10 19Z');
        path(shade,'M-10 6 L-4 8 L-2 28 L-6 28 L-10 18Z',0);
        path(near ? white : metal,'M2 5 L7 7 L6 22Z',0);
        path(index===2 ? accent : metal,'M-7 24 L8 23 L9 30 L-8 32Z');
        if (index === 3 && (!near || glide)) {
          path(joint,'M-7 31 L5 30 L10 36 L10 43 L6 39 L4 43 L3 53 L-1 50 L-4 55 L-7 51 L-10 54 L-10 42Z');
          path(null,'M-4 40 L-7 51 M0 40 L-1 50',1.4);
        } else {
          path(joint,'M-7 31 L6 30 L10 39 L5 46 L-5 44 L-9 40Z');
          path(null,'M-4 36 L-3 43 M1 36 L2 43 M5 36 L6 41',1.7);
        }
        if(!near && index===2) at(4,37,-a.elbow-a.angle-lean+tool(flags.attack?.dive ? Math.PI : .45),() => {
          ctx.scale(1.36+drive*.24,1.5+drive*.65);
          path(gold,'M-3 15 L-3 -24 L4 -24 L3 15Z');
          path(drive ? white : metal,'M-4 -21 L-10 -30 L-6 -39 L-5 -32 L3 -30 L7 -41 L11 -31 L5 -21Z');
          dot(0,-16,6,joint,1.6); dot(0,-16,3,core);
          if (power>.4) path(null,'M-9 -31L-4 -25L5 -25L10 -31',2.3,eyes);
        });
        if(!near && index===0) at(1,29,-a.angle-a.elbow-lean+tool(flags.attack?.dive ? 1.53 : .08-.43*dash),shield);
        if (near && index===0 && power) {
          path(low,'M-12 18L9 14L14 29L9 44L-8 48L-14 37Z');
          path(accent,'M-10 18L9 14L10 26L-9 35Z');
          path(null,'M-11 37L9 32M-10 43L9 38',2.6,eyes);
        }
        if(!near && (index===1 || index===3)) {
          if (index===1) {
            path(low,'M-13 12L-7 7L6 11L13 25L9 47L-8 47L-12 38Z');
            path(accent,'M-11 15L-5 11L6 14L8 34L-10 29Z');
            path(null,'M-7 39H9M-6 44H8',3,eyes);
          }
          dot(-3,24,8,low,2); dot(-3,24,5,eyes);
          if (pull+drive>.01) {
            dot(0,45,14*(pull+drive),eyes);
            dot(0,45,9*(pull+drive),white);
          }
        }
      });
    });
  }

  function jets() {
    if (!cast) return;
    for (let i=0;i<2;i++) at(-15,-54,.38-i*.71-.63*cast,()=>{
      const length=cast*(i ? .85 : 1);
      ctx.scale(length,length);
      path(low,'M0 -9Q-38 -17 -99 -10L-78 0L-67 2L-80 11L-19 14L1 5Z',2.8);
      path(accent,'M-12 -6L-84 -8L-59 4L-72 9L-18 8Z');
      path(white,'M-18 0L-84 -8L-56 -6Z',0);
      path(core,'M-18 6L-59 7L-46 3L-16 1Z',0);
      dot(-10,0,8,metal,2); dot(-10,0,4,core);
      ctx.scale(drive,drive);
      path(core,'M-44 9L-7 10L-64 97L-41 41L-73 67Z',0);
      path(white,'M-33 9L-15 10L-51 61Z',0);
    });
  }

  function cloth() {
    if (index===2) return;
    const wave = Math.sin(t*5.5+index);
    const spread = Math.min(1,wind*.61+(m.tail || 0)*.32+air*.24);
    const tip = 15*Math.sin(t*7.1+.9) + 30*(m.tail || 0) + 4*(m.tailV || 0);
    at(-14,-58,.37+spread*.91-lean+wave*.085+(1-rise)*air*.56+drive*.43,() => {
      ctx.scale(index===1 ? .5 : 1,index===1 ? 1.18 : .97);
      ctx.beginPath(); ctx.moveTo(-5,-3);
      ctx.bezierCurveTo(-42,24,-18+wave*19,60,-43+tip,104+wave*9);
      ctx.lineTo(-27+tip,94); ctx.lineTo(-33+tip,112);
      ctx.bezierCurveTo(7,80,5,53,19,8);
      ctx.closePath(); ctx.fillStyle=low; ctx.fill(); ctx.strokeStyle=ink; ctx.lineWidth=2; ctx.stroke();
      path(accent,'M-6 -1 Q-13 38 -19 51 L-27 76 Q-6 56 7 4Z',0);
      path(highlight,'M-5 0 L-12 38 L0 17Z',0);
      ctx.beginPath(); ctx.moveTo(7,8); ctx.quadraticCurveTo(24-wave*7,58,-3+tip*.45,98);
      ctx.lineTo(-4+tip*.45,87); ctx.lineTo(-17+tip*.45,95);
      ctx.quadraticCurveTo(7+wave*8,56,2,17); ctx.closePath();
      ctx.fillStyle=accent; ctx.fill(); ctx.stroke();
    });
  }

  ctx.save();
  ctx.translate(x,y); ctx.scale(scale*(flags.facing || 1),scale);
  ctx.lineJoin='round'; ctx.lineCap='round';
  if (air<.5) {
    ctx.fillStyle='#0b102499';
    ctx.beginPath(); ctx.ellipse(0,-1,41*width,5,0,0,7); ctx.fill();
  }
  if (dash) {
    ctx.save(); ctx.globalAlpha*=.62;
    path(null,'M-168 -115 L-39 -115 M-108 -81 L-23 -81 M-135 -67 L-40 -67',4,eyes);
    ctx.restore();
  }
  if (index===3) {
    for (let i=0;i<3;i++) {
      ctx.beginPath();
      const a=t*1.9+i*2.1+drive*2.4;
      ctx.ellipse(4+shift,hips-47,70+glide*15+cast*68,22+cast*17,-.48+cast*.84,a,a+1.55);
      ctx.lineWidth=5; ctx.strokeStyle=gold; ctx.stroke();
      ctx.lineWidth=2; ctx.strokeStyle=core; ctx.stroke();
    }
  }
  at(shift,hips,lean,cloth);
  if (index===1) at(shift,hips,lean,jets);
  leg(legs[1],false);
  at(shift,hips,lean,() => arm(1));
  leg(legs[0],true);
  at(shift,hips,lean,() => {
    ctx.translate(0,breathe*1.6);
    body();
    at(4,-80,-lean*.66+.058*breathe+.07-air*.15*rise+.14*drive+.23*use-.29*hurt+.52*fallen+
      (move?.aim ?? 0)*power*.6,head);
    arm(0);
  });
  if (kick>0 && (index===1 || index===2)) {
    if (index===2) ctx.rotate(1.3);
    ctx.beginPath(); ctx.ellipse(0,12*(1-kick),54*(1.4-kick),8,0,0,7);
    ctx.strokeStyle=core; ctx.globalAlpha=kick; ctx.lineWidth=4; ctx.stroke();
  }
  ctx.restore();
}

export function drawPlayer(ctx, p, index, t, multi) {
  const x = p.x+p.w/2, y = p.y+p.h;
  ctx.save();
  if (p.dead) ctx.globalAlpha *= Math.min(1,Math.max(0,p.respawnT*2.5));
  else if (p.invuln>0 && p.invuln<1 && p.hurtTime>0) ctx.globalAlpha *= .82+.18*Math.sin(t*30);
  drawAndroid(ctx,x,y,heights[index],index,p.motion,t,p);
  ctx.restore();
  if (multi) {
    ctx.save();
    ctx.font='bold 9px system-ui'; ctx.textAlign='center';
    ctx.lineWidth=2.6; ctx.strokeStyle=ink; ctx.strokeText('P'+(p.slot+1),x,y-p.h-10);
    ctx.fillStyle=white; ctx.fillText('P'+(p.slot+1),x,y-p.h-10);
    ctx.restore();
  }
}

// K-17 se inclina hacia los pasos del equipo y protege la taza entre las pinzas.
export function drawMechanic(ctx,t,m) {
  ctx.save();
  ctx.scale(-.235*m.facing,.235);
  const box = (x,y,w,h,r,color) => {
    ctx.beginPath(); ctx.roundRect(x,y,w,h,r);
    ctx.fillStyle=color; ctx.fill();
    ctx.strokeStyle=ink; ctx.lineWidth=4; ctx.stroke();
  };
  for (const side of [-1,1]) {
    const x=side*29, k=m.jet ? 12 : m.sitting ? 0 : Math.max(0,Math.sin(m.moving)*side)*14;
    box(x-14,-44-k,28,44,10,joint);
    box(x-8,-39-k,13,34,5,metal);
    if (m.jet) box(x-6,-8,12,23+5*Math.sin(t*22),6,core);
  }
  ctx.translate(0,14*(1-m.lift)+Math.sin(t*2)*2);
  box(-44,-91,85,63,11,ceramic);
  box(-43,-54,84,19,4,gold);
  box(-52,-100,18,55,6,dark);
  box(-20,-109,30,21,6,joint);
  ctx.save();
  ctx.scale(-m.facing,1);
  ctx.font='bold 16px monospace'; ctx.fillStyle=ink; ctx.textAlign='center'; ctx.fillText('K-17',0,-66);
  ctx.restore();
  ctx.save(); ctx.translate(-2,-121+3*Math.sin(t*3)); ctx.rotate(-.28+.2*m.lift+.09*Math.sin(t*2));
  box(12,-49,12,23,5,'#ffa632');
  box(-50,-29,96,55,15,ceramic);
  box(-48,-18,69,37,10,ink);
  box(21,-21,21,33,7,gold);
  const blink=t%3.6>3.46;
  for (const x of [-34,-11]) box(x,blink ? -1 : -10,10,blink ? 4 : 22,4,m.reset ? gold : core);
  ctx.restore();
  ctx.translate(-30,-55);
  ctx.rotate(.07*Math.sin(t*2.4)+.5*m.lift*Math.max(0,Math.cos(t*1.45))**4);
  box(-41,-9,47,17,6,metal);
  box(-50,-36,15,38,7,joint);
  box(-74,-53,21,17,6,white);
  box(-64,-57,24,29,5,ceramic);
  box(-62,-46,20,9,4,'#369499');
  ctx.restore();
}
