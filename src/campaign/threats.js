import { setupDuel, updateDuel } from './bosses.js';
import { T } from '../game/tiles.js';
import { posts, vents, later } from './route.js';
import { hitPlayer, center, feet, clamp } from './combat.js';
import { sentinels } from './stances.js';
import { patrol, walk } from './patrol.js';
import { updateCoils } from './coils.js';

export { phaseTime, danger, barrel } from './stances.js';

// Tamaño, resistencia y respuesta de cada máquina. Las coordenadas se
// expresan en el centro de la base, también al quedar fuera de servicio.
const types = {
  watch:  [32,43,39],
  gun:    [40,46,43],
  shield: [46,57,62],
  pin:    [30,43,82],
  boss:   [84,123,354],
};

export function machine([kind,step,x,y,left,right,opener],id,extra,save) {
  const [width,h,max]=types[kind];
  const fallen=save.fallen?.[id];
  const down=later(save.step,step) || fallen!=null;
  const hp=Math.ceil(max*(1+extra*(kind==='pin' ? .78 : kind==='boss' ? .64 : .32)));
  return {id,kind,step,home:x*T,x:(fallen ?? x)*T,y:y*T,w:width,h,left:left*T,right:right*T,
    dir:-1,max:hp,hp:down ? 0 : hp,state:down ? 'down':'idle',elapsed:down ? 2 : 0,duration:1,
    walk:0,stride:0,hurt:0,block:0,push:0,turn:0,pattern:0,phase:1,targetX:0,targetY:0,
    sentry:!!sentinels[kind],opener,series:0,kick:0};
}

export function createThreats(w,save) {
  w.enemies=posts[w.zone].map((post,id)=>machine(post,id,w.players.length-1,save));
  w.vents = vents[w.zone].map(([x,y,period],i) =>
    ({x:x*T,y:y*T,period,clock:period*(i ? .62 : .23)}));
  setupDuel(w);
}

function environment(w,dt) {
  for (const v of w.vents) {
    if (v.off) continue;
    const prev = v.clock;
    v.clock = (prev+dt)%v.period;
    if (prev < v.period-1.34 && v.clock >= v.period-1.34) w.sound('hiss',v.x);
    if (v.clock < v.period-.68) continue;
    if (prev < v.period-.68) w.sound('steam',v.x);
    for (const p of w.players) {
      if (Math.abs(center(p)-v.x)<20 && feet(p)>v.y-64 && p.y<v.y) hitPlayer(w,p,v.x);
    }
  }
}

export function updateThreats(w,dt) {
  for (const p of w.players) if (p.respite>0) p.respite=Math.max(0,p.respite-dt);
  for (const e of w.enemies) {
    if (e.kind!=='boss') e.elapsed += dt;
    e.hurt = Math.max(0,e.hurt-dt);
    e.block = Math.max(0,e.block-dt);
    if (e.mark>0) e.mark=Math.max(0,e.mark-dt);
    if (e.sentry && (!e.hp || e.state==='stun') && e.lift>0) e.lift=Math.max(0,e.lift-155*dt);
    e.walk=0;
    if (!e.hp || e.kind === 'pin' || e.kind === 'boss' || !w.active(e)) continue;
    if (e.sentry && (e.state==='dodge' || e.state==='live')) e.push=0;
    if (Math.abs(e.push)>1) { walk(e,e.push*dt); e.push*=Math.exp(-dt*10); }
    if (e.kind==='dummy') {
      const p=w.players.filter(q=>!q.dead).sort((a,b)=>Math.abs(center(a)-e.x)-Math.abs(center(b)-e.x))[0];
      if (!p) continue;
      e.window=Math.max(0,e.window-dt);
      if (!e.window) walk(e,clamp(e.home-e.x,-dt*41,dt*41));
      e.dir=Math.sign(center(p)-e.x) || e.dir;
    } else if (e.sentry) patrol(w,e,dt);
  }
  environment(w,dt);
  updateCoils(w,dt);
  updateDuel(w,dt);
}
