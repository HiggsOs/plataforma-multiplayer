import { T } from '../game/tiles.js';
import { stages, crew } from './route.js';
import { controls } from './keys.js';
import { canCast, kits } from './techniques.js';
import { center, feet, clamp } from './combat.js';
import { nearbyAlly, rescueTime } from './aid.js';
import { nearbyDrone } from './rescue.js';
import { nearbySite, objective, waypoints, guardian } from './explore.js';
import { ready } from './districts.js';
import { cabinetHUD } from './memories.js';
import { arenas, curve, progressOf } from './boss-patterns.js';
import { guarded, open as exposed, sentinels } from './stances.js';
import { ink, glowBlue, shape, line, box, disc, ring, place } from './paint.js';

const paper='#fff1cf', copper='#ffb17a', glass='#061b25df';

function vitals(c,p,index) {
  const {eyes,color}=crew[p.index];
  place(c,18,20);
  box(c,-9,-14,36+p.capacity*16,28,glass,14);
  for (let i=0;i<p.capacity;i++) {
    const x=24+i*16;
    place(c,x,0,.22);
    box(c,-6,-8,12,16,'#30454a',3,ink);
    if (p.hp>i) {
      box(c,-5,-7,10,14,p.hp===1 ? '#ff855d' : i===5 ? glowBlue : paper,2);
      box(c,-4,3,8,3,p.hp===1 ? '#b23330' : '#c09167',1);
    }
    c.restore();
  }
  disc(c,0,0,16,ink,color,2);
  ring(c,0,0,18,18,p.dashCd>0 ? '#5e8793' : glowBlue,1.8,0,Math.PI*.5,(1.5-p.dashCd/.56)*Math.PI);
  ring(c,0,0,18,18,p.parryCd>0 ? '#a47755' : paper,1.8,0,-Math.PI*.5,(.5-p.parryCd/.58)*Math.PI);
  if (index) {
    c.fillStyle=eyes; c.textAlign='center'; c.font='bold 13px system-ui'; c.fillText(index,0,4);
  } else {
    shape(c,'M-10 -5L-5 -9H5L10 -5L9 5L3 9H-3L-9 5Z',paper);
    box(c,-8,-4,16,9,ink,3);
    for (const x of [-3,3]) line(c,eyes,2.2,x,-2,x,2);
    shape(c,'M-2 -7L-4 -13L3 -10L2 -7Z',color);
  }
  place(c,0,25);
  if (p.aid) {
    const f=p.aid.elapsed/rescueTime;
    box(c,-8,-8,114,17,glass,8);
    line(c,copper,2.5,-1,0,7,0);
    line(c,copper,2.5,3,-4,3,4);
    box(c,15,-2,82,4,'#554640',2);
    if (f>0) box(c,15,-2,82*f,4,glowBlue,2);
    c.restore(); c.restore();
    return;
  }
  const kit=kits[p.index], ready=canCast(p);
  const f=ready ? 1 : p.specialCd ? 1-p.specialCd/kit.cd : 0;
  box(c,-8,-8,114,17,glass,8);
  c.fillStyle=ready ? kit.color : '#8aa3a6';
  c.font='bold 12px system-ui';
  c.textAlign='center';
  c.fillText(controls(p.device).special,3,4);
  box(c,14,-2,53,4,'#354950',2);
  if (f>0) box(c,14,-2,53*f,4,ready ? kit.color : '#a1bdc8',2);
  for (let i=0;i<3;i++) {
    place(c,76+i*11,0,Math.PI/4);
    const active=p.chain && p.combo>=i;
    box(c,-3,-3,6,6,active ? kit.color : '#435961',1);
    c.restore();
  }
  c.restore(); c.restore();
}

function plate(c,x,y,text,color,size,bg=glass) {
  c.font='600 '+size+'px system-ui';
  c.textAlign='center'; c.textBaseline='middle';
  const length=c.measureText(text).width+24, h=size+13;
  box(c,x-length/2,y-h/2,length,h,bg,7);
  c.fillStyle=color;
  c.fillText(text,x,y+.35);
}

function guidance(w,p) {
  const step=w.progress.step;
  const key=controls(p.device);
  const ram=w.enemies.find(e=>e.ram && e.state==='aim');
  if (ram) return controls(ram.focus.device).down+'  Para el ariete justo al contacto';
  if (w.room) {
    if (w.room==='hold' && w.local.game && Math.abs(center(p)/T-55)<1.2) return null;
    const elapsed=w.t-(w.arrival?.start ?? 0);
    if (elapsed<3.5) return null;
    if (elapsed<8) return objective(w.progress,w.room);
    if (p.ground?.oneway && elapsed<12) return key.down+' + '+key.jump+'  Bajar';
    return null;
  }
  if (!ready(w.progress)) return objective(w.progress);
  switch (step) {
    case 'bridge':
      if (w.cleared(step)) return null;
      if (center(p)<6*T && w.t<5) return key.move+'  Mover     '+key.jump+'  Saltar';
      if (w.enemies[0].flank && !exposed(w.enemies[0])) return key.jump+'  Salta el ataque doble';
      if (w.enemies[0].state==='aim') return key.down+'  Para la pinza al cerrarse el círculo';
      if (exposed(w.enemies[0])) return key.hit+'  Golpea el núcleo abierto';
      return key.hit+'  Atacar     '+key.special+'  Especial     '+key.down+'  Parar';
    case 'lock':
      if (!w.cleared(step) && center(p)>27*T) return key.down+'  Devuelve el disparo justo al llegar';
      if (center(p)>19*T && center(p)<27*T) return key.dash+'  Esquivar';
      break;
    case 'yard':
      if (!w.cleared(step) && center(p)>53*T) return key.dash+'  Cruza la carga al cerrarse el círculo';
      break;
    case 'seal':
      if (!w.cleared(step) && center(p)>81*T) return key.down+' + '+key.hit+'  Picado en el aire';
      break;
    case 'witness':
      return w.cleared(step) ? null : 'Golpea los anclajes cuando brillen';
    case 'cell': return 'Batería  ↖';
    case 'return': return 'K-17  ↘';
    case 'prototype': return !w.boss.engaged ? 'Golpea el núcleo cuando se abra' : null;
  }
  return null;
}

function siteMarker(c,w,size) {
  const cam=w.camera, save=w.progress, [sx,sy]=cam.center();
  const goals=waypoints(w);
  for (const p of w.players) {
    if (w.canUse(p) || nearbyDrone(w,p)) continue;
    const d=nearbySite(w,p);
    if (!d) continue;
    if (d.id==='cup' && p.seated) return true;
    if (d.id==='arcade' && w.local.game) {
      cabinetHUD(c,w,controls(p.device).down);
      return true;
    }
    if (d.id==='whale' && w.t-w.local.activated.whale<7) return true;
    const label=d.id==='bell' && w.local.note ? 'Tañer  '+w.local.note+'/4' : d.label;
    const guard=guardian(w,d);
    if (guard && (guard.state==='aim' || guard.state==='live')) return true;
    const text=guard ? 'Desactiva '+(guard.kind==='watch' ? 'la ' : 'el ')+sentinels[guard.kind].name :
      controls(p.device).down+'   '+label;
    c.font='600 '+size+'px system-ui';
    const half=c.measureText(text).width/2+18;
    const x=sx+(d.x*T-cam.x)*cam.zoom, y=sy+(d.y*T-cam.y)*cam.zoom;
    const color=guard || d.open===false ? copper : glowBlue;
    plate(c,clamp(x,half,cam.vw-half),Math.max(69,y-Math.max(70,(d.target ? 90 : 80)*cam.zoom)-12),text,ink,size,color);
    return true;
  }
  if (!goals.length) return !!w.room || !!save.free;
  const points=[...w.devices,...w.exits].filter(d=>goals.includes(d.id));
  const prom=points.map(d=>({
    x:sx+(d.x*T-cam.x)*cam.zoom,y:sy+(d.y*T-(d.target ? 86 : 64)-cam.y)*cam.zoom,
    exit:!!d.target || !!guardian(w,d),
  }));
  const shown=prom.filter(({x,y})=>x>15 && x<cam.vw-15 && y>34 && y<cam.safe().h-12);
  if (shown.length) {
    for (const q of shown) {
      if (q.exit) continue; // El sello de la puerta es la marca de destino.
      place(c,q.x,q.y+Math.sin(w.fxTime*3)*3,Math.PI/4);
      box(c,-5,-5,10,10,ink,1,paper,1.1);
      box(c,-2.6,-2.6,5.2,5.2,glowBlue,1);
      c.restore();
    }
  } else if (prom.length) {
    const nearest=prom.sort((a,b)=>Math.hypot(a.x-sx,a.y-sy)-Math.hypot(b.x-sx,b.y-sy))[0];
    const {x,y}=nearest;
    const a=Math.atan2(y-sy,x-sx);
    const k=Math.min((sx-18)/Math.abs(x-sx),(sy-55)/Math.abs(y-sy));
    place(c,sx+(x-sx)*k,clamp(sy+(y-sy)*k,76,cam.safe().h-43),a);
    disc(c,0,0,11,glass);
    line(c,glowBlue,2.3,-2,-4,3,0,-2,4);
    c.restore();
  }
  return true;
}

function rescueMarker(c,w,size) {
  const cam=w.camera,[sx,sy]=cam.center(), {h}=cam.safe();
  let prompt=false;
  for (const q of w.players) {
    if (!q.aid) continue;
    const x=sx+(center(q)-cam.x)*cam.zoom, y=sy+(feet(q)-41-cam.y)*cam.zoom;
    const p=q.aid.helper || w.players.find(p=>nearbyAlly(w,p)===q);
    if (p && !prompt) {
      prompt=true;
      if (q.aid.elapsed>.2) continue;
      const hint='P'+(p.slot+1)+'  ·  Mantén '+controls(p.device).down+' para reanimar';
      c.font='600 '+size+'px system-ui';
      const half=c.measureText(hint).width/2+14;
      plate(c,clamp(x,half,cam.vw-half),clamp(y-36*cam.zoom-17,72,h-50),hint,ink,size,glowBlue);
    } else if (x<14 || x>cam.vw-14 || y<15 || y>h-12) {
      place(c,clamp(x,19,cam.vw-19),clamp(y,77,h-50));
      disc(c,0,0,11,glass,copper);
      line(c,copper,2.4,-4,0,4,0);
      line(c,copper,2.4,0,-4,0,4);
      c.rotate(Math.atan2(y-sy,x-sx));
      line(c,copper,2.4,12,-4,16,0,12,4);
      c.restore();
    }
  }
  return prompt;
}

function target(c,w,size) {
  const cam=w.camera, {step}=w.progress, {x,y,use,auto}=stages[step];
  if (x==null) return;
  const p=w.players.find(p => w.canUse(p));
  for (const q of w.players) {
    const drone=nearbyDrone(w,q);
    if (!drone) continue;
    const dx=cam.center()[0]+(drone.x-cam.x)*cam.zoom;
    const dy=cam.center()[1]+(drone.y-54-cam.y)*cam.zoom;
    plate(c,clamp(dx,75,cam.vw-75),Math.max(63,dy),controls(q.device).down+'   Reparar',ink,size,glowBlue);
  }
  if (siteMarker(c,w,size)) return;
  const enemy=w.enemies.find(e => e.hp>0 && w.active(e));
  const gx=enemy ? enemy.x : (x+.5)*T;
  const gy=enemy ? enemy.y-enemy.h-15 : y*T-(step==='cell' ? 52 : 70);
  const px=cam.center()[0]+(gx-cam.x)*cam.zoom;
  const py=cam.center()[1]+(gy-cam.y)*cam.zoom;
  const onScreen=px>10 && px<cam.vw-10 && py>0 && py<cam.vh;
  if (!onScreen) {
    place(c,clamp(px,18,cam.vw-18),clamp(py,cam.vh*.32,cam.vh*.61),
      Math.atan2(py-cam.vh*.5,px-cam.vw*.5));
    disc(c,0,0,11,glass);
    line(c,enemy ? copper : glowBlue,2.4,-2,-4,3,0,-2,4);
    c.restore();
  } else if (!auto && !enemy) {
    const bob=Math.sin(w.fxTime*3)*2;
    if (p) {
      const text=controls(p.device).down+'   '+use;
      plate(c,clamp(px,72,cam.vw-72),Math.max(64,py+bob),text,ink,size,glowBlue);
    } else {
      place(c,px,Math.max(54,py)+bob,Math.PI/4);
      box(c,-6,-6,12,12,ink,1,paper,1.1);
      box(c,-3,-3,6,6,glowBlue,1);
      c.restore();
    }
  }
}

function rival(c,w,width,height,touch,size) {
  const b=w.spar?.enemy ?? w.duel, witness=b.kind==='witness';
  const f=progressOf(b), open=b.state==='recover' || b.state==='stun';
  const color=open ? glowBlue : witness ? '#ccbcff' : w.spar && guarded(b) ? '#ffd26d' : copper;
  const landscape=touch && width>height;
  const y=touch && !landscape ? height-202 : height-(height<500 ? 19 : 35);
  const half=Math.min(192,landscape ? Math.max(48,width/2-198) : width*.36);
  const items=witness ? w.enemies.filter(e=>e.kind==='pin') : [b];
  place(c,width/2,y);
  c.globalAlpha=Math.min(1,(w.spar ? w.t : b.age)*3)*(b.state==='down' ? 1-curve(f,0,.62) : 1);
  if (b.state==='wake' && !landscape) {
    const hint=witness ? 'Golpea los anclajes cuando brillen' : 'Golpea el núcleo cuando se abra';
    plate(c,0,-48,hint,glowBlue,size);
  }
  let name=w.spar?.name ?? arenas[b.kind].name;
  if (w.spar && !landscape) {
    const action=open ? 'Vulnerable' : b.state==='dodge' ? 'Esquiva' :
      b.state==='aim' || b.state==='live' ? (b.flank ? 'Dos flancos' : b.retort ? 'Contraataque' : 'Ataque') :
      guarded(b) ? 'Guardia' : '';
    if (action) name+='  ·  '+action;
  }
  c.font='bold '+size+'px system-ui';
  c.textAlign='center'; c.textBaseline='middle';
  const label=c.measureText(name).width/2;
  for (const side of [-1,1]) {
    if (half>label+37) {
      line(c,color+'99',1,side*half,-19,side*(label+23),-19);
      place(c,side*(label+15),-19,Math.PI/4);
      box(c,-2,-2,4,4,color);
      c.restore();
    }
    place(c,side*half,0,0,side,1);
    shape(c,'M0 -4L16 -8L10 0L17 4L0 4Z',ink,color,1.2);
    line(c,color,1.4,2,0,8,-1);
    if (b.expert) {
      line(c,copper,1.5,22,-7,16,0,22,5);
      line(c,paper,1.5,27,-7,21,0,27,5);
    }
    c.restore();
  }
  c.lineWidth=3; c.strokeStyle=ink;
  c.strokeText(name,0,-19);
  c.fillStyle=open ? glowBlue : paper;
  c.fillText(name,0,-19);
  box(c,-half,-5,2*half,10,'#07151ff7',3,color+'9f',1);
  for (const [i,e] of items.entries()) {
    const len=witness ? half-9 : 2*half-4;
    const x=i===0 ? -half+2 : 7;
    if (e.hp) {
      const length=len*e.hp/e.max;
      box(c,x,-2.5,length,5,e.hurt>.09 ? paper : color,1.5);
      box(c,x,-2,length,1.25,'#fffde880');
    }
  }
  if (witness) {
    place(c,0,0,Math.PI/4);
    box(c,-6,-6,12,12,ink,1,color,1.3);
    box(c,-3,-3,6,6,color,1);
    c.restore();
  } else if (!w.spar) for (const part of [.3,.65]) {
    const x=(2*part-1)*(half-2);
    line(c,ink,3,x,-4,x,4);
    line(c,paper,1,x,-6,x,-2);
  }
  if (open) {
    const r=half*(1-f);
    line(c,glowBlue,1.6,-r,9,r,9);
  }
  c.restore();
}

export function drawHUD(c,view,w) {
  if (w.training) return trainingHUD(c,view,w);
  const width=view.w, height=view.h, touch=!!view.inset?.b;
  const scale=height<485 || width<580 ? .82 : 1;
  const size=scale<1 ? 12 : 14;
  const solo=w.players.length===1;
  const columns=clamp(Math.floor((width-156)/(135*scale)),1,4);
  const p=w.players.find(p => !p.dead) || w.players[0];
  place(c,15,12,0,scale,scale);
  w.players.forEach((p,i) => {
    place(c,(i%columns)*135,Math.floor(i/columns)*58);
    vitals(c,p,solo ? 0 : i+1);
    c.restore();
  });
  c.restore();
  const rescuing=!solo && rescueMarker(c,w,size);
  if (!w.spar && !rescuing) target(c,w,size);
  const y=touch ? (width<height ? height-203 : 68) : height-36;
  if (w.spar || w.duel?.engaged) {
    rival(c,w,width,height,touch,size);
  } else if (rescuing) {
    return;
  } else if (w.message && w.t<w.message.until) {
    const {from,text,until}=w.message;
    c.save();
    c.globalAlpha=Math.min(1,(until-w.t)*3);
    const message=from+'   ·   '+text;
    c.font='600 '+size+'px system-ui';
    if (c.measureText(message).width<width-44) plate(c,width/2,y,message,paper,size);
    else {
      const n=text.lastIndexOf(' ',Math.ceil(text.length*.6));
      plate(c,width/2,y-25,text.slice(0,n),paper,size);
      plate(c,width/2,y,text.slice(n+1),paper,size);
    }
    c.restore();
  } else if (w.arrival && w.t-w.arrival.start<3.5) {
    c.save();
    const elapsed=w.t-w.arrival.start;
    c.globalAlpha=clamp((3.5-elapsed)*2,0,1);
    const title=w.arrival.name;
    c.font='600 '+(size+3)+'px system-ui';
    const hw=Math.min(c.measureText(title).width/2+17,width/2-6);
    for (const s of [-1,1]) line(c,glowBlue,1,width/2+s*(hw+4),y,width/2+s*(hw+35),y);
    plate(c,width/2,y,title,paper,size+3);
    c.restore();
  } else {
    const hint=guidance(w,p);
    if (hint && !w.players.some(q => w.canUse(q) || nearbyDrone(w,q) || nearbySite(w,q))) {
      c.save();
      c.font='600 '+size+'px system-ui';
      if (c.measureText(hint).width<width-35) plate(c,width/2,y,hint,paper,size);
      else {
        const split=hint.lastIndexOf(' ',Math.round(hint.length*.56));
        plate(c,width/2,y-25,hint.slice(0,split),paper,size);
        plate(c,width/2,y,hint.slice(split+1),paper,size);
      }
      c.restore();
    }
  }
}

// La práctica reserva el centro para el movimiento y muestra las teclas
// del dispositivo que controla al primer operativo.
function trainingHUD(c,view,w) {
  const p=w.players[0], d=w.training, info=kits[p.index];
  const keys=controls(p.device);
  const {w:width,h:height}=view;
  const small=height<485 || width<620, tall=width<height;
  const touch=!!view.inset?.b;
  const compact=!tall && (height<510 || width<800);
  const color=info.color;
  const completed=w.t<d.completed;
  const active=w.t<d.until ? d.link : 0;
  const z=compact ? .74 : small ? Math.min(.88,(width-20)/338) : 1;
  const y=small ? 62 : 88;
  const x=small && tall ? (width-z*338)/2 : 18;
  place(c,compact ? 11 : x,compact ? 54 : y,0,z,z);
  box(c,0,0,compact ? 218 : 338,68,glass,6);
  box(c,0,3,3,62,color,2);
  if (!compact) {
    c.font='700 21px system-ui';
    c.fillStyle=paper;
    c.fillText(crew[p.index].name,14,27);
    c.font='600 14px system-ui';
    c.fillStyle=color;
    c.fillText(info.name,14,49);
  }
  const start=(compact ? 110 : 311)-(compact ? 21 : 42)*(info.keys.length-1);
  for (let i=0;i<info.keys.length;i++) {
    const x=start+i*42, name=info.keys[i], lit=active>i;
    const accent=name==='special' ? color : paper;
    if (i) line(c,'#a2bfbe',1.31,x-23,24,x-19,28,x-23,32);
    box(c,x-14,14,28,28,lit ? accent : '#17303a',5,lit ? '#ffffff' : accent,lit && completed ? 2 : 1);
    c.textAlign='center';
    c.font='bold 16px system-ui';
    c.fillStyle=lit ? ink : accent;
    c.fillText(keys[name],x,34);
  }
  const bar=28+42*(info.keys.length-1);
  box(c,start-14,50,bar,4,'#3b575d',2);
  const fraction=canCast(p) ? 1 : p.specialCd ? 1-p.specialCd/info.cd : 0;
  if (fraction>0) box(c,start-14,50,bar*fraction,4,color,2);
  c.restore();

  const bottom=touch && tall ? height-184 : height-38;
  const statX=tall ? width/2 : width-18-z*92;
  const statY=compact ? 79 : small && tall ? y+93 : y+32;
  place(c,statX,statY,0,z,z);
  box(c,-92,-31,184,62,glass,5);
  line(c,'#335762',1,0,-19,0,19);
  for (const [index,n] of [d.hits,d.total].entries()) {
    c.textAlign='center';
    c.font='800 24px system-ui';
    c.fillStyle=d.hurt>0 ? color : paper;
    c.fillText(n,index ? 46 : -46,0);
    c.fillStyle='#a3c6c9';
    c.font='bold 11px system-ui';
    c.fillText(index ? 'DAÑO' : 'IMPACTOS',index ? 46 : -46,18);
  }
  c.restore();
  const reminder=p.index===3 ? 'Pulsa '+keys.special+' y mantén '+keys.hit+' para rematar.' :
    'Mantén '+keys.hit+' y pulsa '+keys.special+' al '+(p.index===2 ? 'tercer' : 'segundo')+' golpe.';
  const move=completed ? 'Combo completo' : p.flash ? p.lastMove : '';
  if (move || !touch || tall) {
    const text=move || reminder;
    plate(c,width/2,bottom,text,move ? color : paper,small ? 12 : 15);
  }
}
