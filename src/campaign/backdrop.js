import { T } from '../game/tiles.js';
import { ink, glowBlue, shape, line, disc, ring, box, glow, cable, place } from './paint.js';

const panoramas = {};
const scenes={
  market:'mercado',garden:'jardin',pumps:'bombas',hold:'bodega',light:'eclipse',
  rail:'estacion',archive:'archivo',tower:'senales',lookout:'senales',
};
const tau=Math.PI*2;
const fract = n => n-Math.floor(n);

export function prepareArt() {
  if (panoramas.bahia) return;
  for (const src of new Set(['bahia','turbina',...Object.values(scenes)])) {
    const image=new Image();
    image.src=new URL('./art/'+src+'.webp',import.meta.url).href;
    panoramas[src]=image;
  }
}

function birds(c,t,w,h) {
  for (let i=0;i<9;i++) {
    const u=fract(.28+t*.027+i*.012);
    const y=h*(.34+.045*Math.sin(t*.63-i*.3)+.016*Math.cos(i*7)+Math.abs(4-i)*.012);
    const f=Math.sin(t*7-i*1.4);
    const s=(.75+.24*Math.sin(i*6.75))*h/780;
    place(c,u*w,y,-.17,s,s);
    line(c,'#153044db',1.43,-7,-3*f,-4,-1-1.7*f,0,0,4,-1-1.8*f,7,-3*f);
    c.restore();
  }
}

function sunDust(c,w,h,t,underground) {
  for (let i=0;i<58;i++) {
    const u=fract(i*.618-t*(.003+.0015*(i%4)));
    const v=fract(i*.432+t*(i%2 ? .012 : -.0085)+Math.sin(t*.49+i)*.012);
    const x=w*u, y=h*v;
    const color=i%4 && underground ? '#9ffff1' : '#ffce88';
    c.globalAlpha=.12+.54*Math.pow(.5+.5*Math.sin(t*1.83+i),2);
    if (i%7===1) glow(c,x,y,6,color,.39);
    disc(c,x,y,.53+.39*(i%3),color);
  }
  c.globalAlpha=1;
}

function water(c,w,h,t,y,off) {
  for (let i=0;i<78;i++) {
    const v=fract(i*.4577);
    const x=w*fract(i*.618+.005*t+.008*Math.sin(1.31*t+i)-off), py=y+v*(h-y);
    const r=w*(.006+.021*fract(.7*i))*(.58+.41*Math.cos(i*.74+t*2));
    line(c,i%6 ? '#91ede824' : '#ffcc8552',.6+v,x-r,py,x+r,py+Math.sin(t+i)*.47);
  }
}

function roomSky(c,view,w,image) {
  const {w:width,h:height}=view, {camera:cam,room,fxTime:t}=w;
  const ratio=image.naturalWidth/image.naturalHeight;
  const sw=Math.max(width*1.27,height*ratio*1.26),sh=sw/ratio;
  const k=Math.min(.4,width/(2*cam.zoom*T*w.level.w));
  const u=Math.max(0,Math.min(1,(cam.x/(w.level.w*T)-k)/(1-2*k)));
  const v=Math.max(0,Math.min(1,(cam.y/T+.2)/12));
  const x=(width-sw)*(room==='lookout' ? .03+.19*u : u), y=(height-sh)*v;
  c.drawImage(image,x,y,sw,sh);
  const waterline={market:.84,garden:.84,light:.77,lookout:.75,tower:.75}[room];
  if (waterline && y+waterline*sh<height) water(c,width,height,t,y+waterline*sh,u*.41);
  c.save();
  c.translate(x,y);
  c.scale(sw/1920,sh/819);
  if (room==='archive') {
    const paired=w.progress.marks?.includes('paired');
    for (const [i,[x,y]] of [[686,469],[818,390],[960,346],[1114,408],[1253,458]].entries()) {
      const color=i===4 ? '#ffad63' : '#95ffe4';
      glow(c,x,y,121,color,(paired ? .54 : .14)*(.7+.27*Math.sin(t*3-i)));
    }
  }
  if (room==='market') {
    for (const [x,y] of [[326,536],[840,502],[1018,577],[1415,551],[1746,558]]) {
      glow(c,x,y,77,'#ffb154',.26+.07*Math.sin(t*2.4+x));
    }
  }
  if (room==='hold') glow(c,973,421,172,'#6ef2ee',.26+.1*Math.sin(t*1.6));
  if (room==='tower' || room==='lookout') {
    glow(c,120,494,28,'#ffcd86',.52+.48*Math.sin(t*2.9));
    for (let i=0;i<94;i++) {
      const x=fract(i*.729)*1920,y=fract(i*.1387)*321;
      c.globalAlpha=.33+.32*Math.sin(t*1.63+i);
      disc(c,x,y,1.24,'#d4fffe');
    }
  }
  c.restore();
}

export function backdrop(c,view,w) {
  prepareArt();
  const {w:width,h:height}=view;
  const image=panoramas[scenes[w.room] || (w.zone ? 'turbina' : 'bahia')], cam=w.camera;
  const u=cam.x/(w.level.w*T);
  const t=w.fxTime;
  box(c,0,0,width,height,w.zone ? '#143238' : '#193a4a');
  if (image.naturalWidth && w.room) roomSky(c,view,w,image);
  else if (image.naturalWidth) {
    const aspect=image.naturalWidth/image.naturalHeight;
    const sw=Math.max(width,height*aspect)*1.04, sh=sw/aspect;
    const pan=w.zone ? .27+.64*u : (width<height ? .6+.21*u : .45+.51*u);
    const dy=Math.max(height-sh,Math.min(0,(height-sh)*.47+(8*T-cam.y)*.12));
    c.drawImage(image,(width-sw)*pan,dy,sw,sh);
    water(c,width,height,t,dy+.75*sh,u*.36);
  }
  if (!w.zone && !w.room || w.room==='lookout') birds(c,t,width,height);
  const tint=c.createLinearGradient(0,0,0,height);
  tint.addColorStop(0,'#030d218c'); tint.addColorStop(.27,'#0b1a2900');
  tint.addColorStop(.6,'#2064630a'); tint.addColorStop(1,'#0010248c');
  box(c,0,0,width,height,tint);
}

export function atmosphere(c,view,w) {
  const {w:width,h:height}=view, t=w.fxTime;
  const cam=w.camera;
  sunDust(c,width,height,t,w.zone);
  if (!w.zone && !w.room || w.room==='light') {
    // Llovizna del mar, con tres velocidades de deriva y distinta profundidad.
    for (let i=0;i<82;i++) {
      const x=width*fract(i*.618034-(t%500)*(.047+.015*(i%3))-cam.x*.0008);
      const y=height*fract(i*.893+t*(.52+.13*(i%3)));
      line(c,'#dbfff520',.6,x,y,x-1.7,y+6+i%6);
    }
  }
  const g=c.createRadialGradient(width*.5,height*.51,height*.17,width*.5,height*.48,Math.hypot(width,height)*.57);
  g.addColorStop(0,'#04102200'); g.addColorStop(.62,'#0410220c'); g.addColorStop(1,'#010917b2');
  box(c,0,0,width,height,g);
}

// Un sustituto de tinta para los navegadores que no crean un contexto WebGL2.
export function silhouettes(c,w) {
  if (w.zone || !w.launch && w.camera.worldRect().x0>48*T) return;
  const u=w.launch?.time;
  const ships=w.launch ? [[w.camera.x/T-9+4.8*u,w.camera.y/T+11-6*u-2.4*u*u,11,false]]
    : [[3,5.91,14,false],[12.7,1.71,17,true]];
  for (const [x,y,z,broken] of ships) {
    const cam=w.camera, d=cam.vh/(2*T*cam.zoom*Math.tan(21*Math.PI/180)), s=d/(d+z);
    const px=cam.x+(x*T-cam.x)*s, py=cam.y+(y*T-cam.y)*s;
    place(c,px,py,w.launch ? -1.31 : broken ? .27+Math.sin(w.fxTime*.7)*.07 : 0,s*1.38,s*1.38);
    if (!broken && !w.launch) {
      box(c,-90,17,180,7,ink);
      for (const x of [-69,-51,51,69]) box(c,x,22,3,200,ink);
    }
    const hull=c.createLinearGradient(0,-23,0,20);
    hull.addColorStop(0,broken ? '#ae7c56' : '#dce5ec');
    hull.addColorStop(.57,broken ? '#56382e' : '#718292');
    hull.addColorStop(.6,'#243347'); hull.addColorStop(1,'#101624');
    shape(c,'M-65 -9L-77 -37H-66L-43 -15L-6 -23L21 -19L77 6L64 13H-55Z',hull);
    shape(c,'M-3 -15L22 -15L51 -1L8 -5Z',ink);
    shape(c,'M-74 3L-31 -1L-5 11L-18 22H-71Z',hull);
    const light=broken ? '#ff8528' : glowBlue;
    line(c,light,1.9,-55,12,-24,12);
    disc(c,-71,12,9,ink,light,2); disc(c,-71,12,4,light);
    glow(c,-71,12,24,light,.6);
    c.restore();
  }
}

function gondola(c,x,y,t) {
  place(c,x,y,Math.sin(t*1.67)*.05);
  line(c,ink,2,0,0,-10,17,10,17,0,0);
  box(c,-21,16,42,21,ink,5);
  for (let i=-2;i<=2;i++) box(c,i*7-2,20,5,8,i===1 ? '#eeac70' : '#528886',1.4);
  line(c,'#4b7678',1,-18,34,18,34);
  c.restore();
}

function beaconTower(c,t) {
  shape(c,'M-22 189L-11 -41L11 -41L22 189Z',ink);
  box(c,-18,-54,36,15,ink,3);
  box(c,-23,-42,46,4,ink);
  line(c,ink,1,0,-82,0,-51);
  for (let k=-1;k<=1;k++) box(c,k*8-3,-51,6,8,'#ffc580',1);
  for (const x of [-5,5]) line(c,'#4d7773',1,x,-36,x*1.8,118);
  place(c,0,-47,Math.sin(t*.57)*.21);
  const d=Math.cos(t*.53);
  const g=c.createLinearGradient(0,0,d*342,0);
  g.addColorStop(0,'#ffd7998c'); g.addColorStop(1,'#fff5c200');
  c.fillStyle=g;
  c.beginPath(); c.moveTo(0,-6); c.lineTo(342*d,-38); c.lineTo(342*d,38); c.lineTo(0,5); c.fill();
  glow(c,0,0,40,'#ffcc93',.57);
  c.restore();
}

export function horizon(c,w) {
  const cam=w.camera, t=w.fxTime;
  // El funicular y los faros se mueven menos que la línea de atraque.
  place(c,cam.x*.48,(cam.y-8*T)*.36);
  c.globalAlpha=.48;
  if (!w.zone) {
    for (const x of [15,38,54]) {
      place(c,x*T,7.58*T,0,x===38 ? 1.1 : .78,x===38 ? 1.1 : .78);
      beaconTower(c,t+x);
      c.restore();
    }
    cable(c,18*T,2*T,47*T,1.3*T,90,ink,1.2);
    cable(c,18*T,2*T-4,47*T,1.3*T-4,90,ink,.6);
    for (let i=0;i<3;i++) {
      const k=fract(t*.022+i/3);
      gondola(c,(18+29*k)*T,(2-.7*k)*T+180*k*(1-k),t+i);
    }
  } else {
    for (const x of [5,22,42,56]) {
      place(c,x*T,353,Math.sin(x)+t*.064);
      const radius=x===22 ? 137 : 93;
      for(let i=0;i<12;i++) {
        c.rotate(tau/12);
        line(c,ink,7,0,10,0,radius);
        line(c,ink,3,0,60,27,79);
      }
      ring(c,0,0,radius,radius,ink,14);
      ring(c,0,0,radius-10,radius-10,'#537267',1.2);
      ring(c,0,0,radius-23,radius-23,ink,3);
      disc(c,0,0,24,ink);
      c.restore();
    }
  }
  c.restore();
}
