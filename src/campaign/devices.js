import { T } from '../game/tiles.js';
import { attackColors, center, feet, clamp } from './techniques.js';
import { hitEnemy, hitPlayer, protectedSide } from './impact.js';
import { evades } from './stances.js';

const altitude=e=>e.y-e.h*.54-(e.lift || 0);
const solid=(w,x,y)=>w.level.def(Math.floor(x/T),Math.floor(y/T)).solid;

// La trayectoria y la adquisición de blanco comparten las paredes del nivel.
// Las pasarelas se pueden atravesar, igual que con un disparo normal.
export function clear(w,x,y,x1,y1) {
  const n=Math.ceil(Math.hypot(x1-x,y1-y)/8);
  for (let i=1;i<=n;i++) if (solid(w,x+(x1-x)*i/n,y+(y1-y)*i/n)) return false;
  return true;
}

function target(w,p,x,y,range,dir=0) {
  let best=null, rank=Infinity;
  for (const e of w.enemies) {
    if (!e.hp || !w.active(e)) continue;
    const dx=e.x-x, dy=altitude(e)-y;
    if (dir && dx*dir < -e.w*.5) continue;
    if (e.kind==='pin' || e.kind==='boss') {
      if (!w.duel?.inside.has(p.slot) || e.kind==='pin' && !e.exposed) continue;
    }
    if (protectedSide(e,Math.sign(dx))) continue;
    const distance=Math.hypot(dx,dy);
    if (distance>range || !clear(w,x,y,e.x,y+dy)) continue;
    const score=distance-(e.mark>0 ? range : 0);
    if (score<rank) { best=e; rank=score; }
  }
  return best;
}

function fire(w,p,x,y,angle,speed,distance,power,kind) {
  const color=attackColors[p.index];
  const vx=Math.cos(angle), vy=Math.sin(angle);
  const heavy=kind==='pierce';
  w.shots.push({x,y,vx:vx*speed,vy:vy*speed,life:(distance+.5)/speed,
    owner:p,color,power,heavy,kind,hit:heavy ? new Set() : null});
  w.effect('muzzle',x,y,color,1,heavy ? .22 : .14,{angle,heavy});
}

// En tierra se conserva el tiro horizontal. Al saltar, el brazo sigue la
// elevación del blanco más cercano que quede delante de Kaiku.
export function pulse(w,p,a,power,offset=0) {
  const x=center(p), y=feet(p)-p.h*.59+offset;
  const e=!p.onGround && target(w,p,x,y,a.reach,a.dir);
  const angle=e ? Math.atan2(altitude(e)-y,Math.max(1,(e.x-x)*a.dir)) : 0;
  a.aim=angle;
  const piercing=a.combo===2;
  const muzzleX=x+Math.cos(angle)*a.dir*8, muzzleY=y+Math.sin(angle)*8;
  if (!clear(w,x,y,muzzleX,muzzleY)) return;
  fire(w,p,muzzleX,muzzleY,a.dir>0 ? angle : Math.PI-angle,piercing ? 752 : 590,
    a.reach-8,power,piercing ? 'pierce' : 'pulse');
  w.sound('pulse',x,a.combo ?? 1);
}

export function deploy(w,p,dir) {
  const x=center(p), y=feet(p)-p.h*.66;
  let dx=20;
  while (dx>0 && !clear(w,x,y,x-dir*dx,y-31)) dx-=2;
  const dest=x-dir*dx;
  const focused=target(w,p,dest,y-31,4.5*T)?.mark>0;
  p.turret={x,y,x0:x,y0:y,home:dest,dir,angle:0,age:0,wait:focused ? .16 : .32,
    unfold:focused ? .16 : .27,ammo:5,recoil:0};
}

function track(w,p,dt) {
  const d=p.turret;
  d.age+=dt;
  d.wait-=dt;
  d.recoil=Math.max(0,d.recoil-dt*7);
  // Primero se despliega. Al agotarse la batería se pliega hacia la mochila,
  // incluso si el jugador se ha alejado del lugar de despliegue.
  if (d.returning || d.age>=4 || !d.ammo && d.recoil<=0 || p.dead) {
    if (!d.returning) {
      d.returning={x:d.x,y:d.y,t:0};
      w.sound('recall',d.x);
    }
    const back=d.returning, f=Math.min(1,(back.t+=dt)/.35);
    d.x=back.x+(center(p)-back.x)*f;
    d.y=back.y+(feet(p)-p.h*.66-back.y)*f-Math.sin(f*Math.PI)*29;
    if (f>=1) p.turret=null;
    return;
  }
  const lift=Math.min(1,d.age/d.unfold);
  d.x=d.x0+(d.home-d.x0)*lift;
  d.y=d.y0-31*lift-Math.sin(lift*Math.PI)*13-Math.sin(d.age*5)*2;
  const e=target(w,p,d.x,d.y,4.5*T);
  if (!e || lift<1) return;
  d.dir=Math.sign(e.x-d.x) || d.dir;
  d.angle=Math.atan2(altitude(e)-d.y,Math.abs(e.x-d.x));
  if (d.wait<=0) {
    fire(w,p,d.x,d.y,d.dir===1 ? d.angle : Math.PI-d.angle,e.mark>0 ? 740 : 510,5*T,4,'auxiliary');
    d.ammo--;
    d.recoil=1;
    d.wait=.72;
    w.sound('sentry',d.x);
  }
}

export function openField(w,p,a) {
  const x=center(p), y=feet(p)-p.h*.52;
  let dx=60;
  while (dx>0 && !clear(w,x,y,x+dx*a.dir,y)) dx-=4;
  p.field={x:x+dx*a.dir,y,radius:a.reach,dir:a.dir,age:0,duration:1.54,power:a.power,hit:new Set()};
}

export function closeField(w,p,detonate=false) {
  const f=p.field;
  p.field=null;
  w.effect('implode',f.x,f.y,attackColors[3],f.dir,detonate ? .46 : .25,{detonate,radius:f.radius});
  if (detonate) {
    w.sound('implode',f.x);
    w.camera.shake=Math.max(w.camera.shake,2.25);
    for (const e of w.enemies) if (inside(w,f,e)) {
      hitEnemy(w,e,p,10,Math.sign(e.x-center(p)) || f.dir,{heavy:true,pull:true});
    }
  }
}

function inside(w,f,e) {
  if (!e.hp || !w.active(e)) return false;
  const dx=Math.max(0,Math.abs(e.x-f.x)-e.w*.5);
  const dy=Math.max(0,Math.abs(altitude(e)-f.y)-e.h*.45);
  return Math.hypot(dx,dy)<=f.radius && clear(w,f.x,f.y,e.x,altitude(e));
}

function attract(w,p,dt,pulled) {
  const f=p.field;
  f.age+=dt;
  if (f.age>=f.duration || p.dead) { closeField(w,p); return; }
  for (const e of w.enemies) {
    if (!inside(w,f,e)) continue;
    if (!f.hit.has(e)) {
      f.hit.add(e);
      hitEnemy(w,e,p,f.power,Math.sign(e.x-center(p)) || f.dir,{auxiliary:true});
    }
    // Dos campos no suman velocidad. Las bases fijas y los blindados
    // conservan su posición y todos los ataques del jefe siguen activos.
    if (e.hp && !pulled.has(e) && ['watch','gun','dummy'].includes(e.kind)) {
      e.push=clamp((f.x-e.x)*5,-118,118);
      pulled.add(e);
    }
  }
  for (const s of w.shots) {
    if (s.owner || s.source?.kind!=='gun' || Math.hypot(s.x-f.x,s.y-f.y)>f.radius ||
      !clear(w,f.x,f.y,s.x,s.y)) continue;
    const angle=Math.atan2(altitude(s.source)-s.y,s.source.x-s.x);
    Object.assign(s,{owner:p,vx:Math.cos(angle)*485,vy:Math.sin(angle)*485,
      life:.85,power:19,color:attackColors[3],kind:'vector'});
    w.effect('parry',s.x,s.y,s.color,f.dir,.24);
    w.sound('bend',s.x);
  }
}

export function updateShots(w,dt) {
  const pulled=new Set();
  for (const p of w.players) {
    if (p.turret) track(w,p,dt);
    if (p.field) attract(w,p,dt,pulled);
  }
  for (const s of w.shots) {
    s.life-=dt;
    s.x+=s.vx*dt;
    s.y+=s.vy*dt;
    if (solid(w,s.x,s.y)) s.life=0;
    if (s.life<=0) {
      w.effect('puff',s.x,s.y,s.color,1,.15);
    } else if (s.owner) {
      for (const e of w.enemies) {
        const base=e.y-(e.lift || 0);
        if (!e.hp || !w.active(e) || s.hit?.has(e) || !s.reflected && evades(e,Math.sign(s.vx)) || Math.abs(s.x-e.x)>e.w/2+6 ||
          s.y<base-e.h-5 || s.y>base+3) continue;
        const returned=s.reflected || s.kind==='vector' && s.source===e;
        const hit=hitEnemy(w,e,s.owner,s.power,Math.sign(s.vx),
          {heavy:s.heavy,counter:returned,auxiliary:s.kind==='auxiliary'});
        if (!s.hit || !hit) { s.life=0; break; }
        s.hit.add(e);
      }
    } else for (const p of w.players) {
      if (Math.abs(s.x-center(p))>p.w/2+5 || s.y<p.y-4 || s.y>feet(p)+3) continue;
      if (hitPlayer(w,p,s.x-s.vx*dt,s.source,s)) {
        if (!s.owner) s.life=0;
        break;
      }
    }
  }
  w.shots=w.shots.filter(s=>s.life>0);
}
