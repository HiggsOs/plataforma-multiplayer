import { T } from '../game/tiles.js';
import { center, feet } from './techniques.js';
import { arenas, floorY } from './boss-patterns.js';

export const rescueTime=1;
export const rescueHealth=2;

// Conservar un apoyo fijo, incluso al subir al tranvía o al caer al agua.
// La posición del centro debe ser válida, no basta con rozar un borde.
export function rememberFloor(w,p) {
  if (p.dead || !p.onGround) return;
  const x=center(p), y=Math.round(feet(p));
  if (w.level.standable(x,y)) {
    p.refuge ??= {};
    p.refuge.x=x;
    p.refuge.y=y;
  }
}

export function leaveBody(w,p) {
  rememberFloor(w,p);
  const {x,y}=p.refuge || w.spawn;
  Object.assign(p,{dead:true,hp:0,x:x-p.w/2,y:y-p.h,baseY:y,onGround:true,
    vx:0,vy:0,standOn:null,attack:null,dash:0,dashing:false,parry:0,useTime:0,
    seated:0,trail:[],helping:false,aid:{elapsed:0,helper:null}});
}

// Si se cierra la arena, los caídos quedan justo al alcance por dentro.
// Un jugador vivo que sigue fuera conserva la posibilidad de entrar.
export function regroup(w,b) {
  const edge=arenas[b.kind].left;
  for (const p of w.players) {
    if (!p.aid || p.x>=edge) continue;
    p.refuge={x:edge+T,y:floorY};
    p.onGround=false;
    leaveBody(w,p);
    w.effect('ring',center(p),feet(p)-13,p.color,1,.5);
  }
}

export function nearbyAlly(w,p) {
  if (p.dead || !p.onGround || w.players.length<2) return;
  let best=T*1.7, ally;
  for (const q of w.players) {
    if (!q.aid || Math.abs(feet(q)-feet(p))>T*.44) continue;
    const distance=Math.abs(center(p)-center(q));
    if (distance<best) { best=distance; ally=q; }
  }
  return ally;
}

// Un toque sigue siendo una parada. Para enlazar los núcleos hay que
// quedarse junto al aliado y mantener pulsado, sin atacar ni desplazarse.
function helping(w,p,input) {
  if (p.dead || p.stun || p.attack || p.dash || p.useTime || Math.abs(p.vx)>10) return;
  const {held}=input.ctrl(p.device);
  if (!held.down || held.jump || held.left || held.right || held.dash || held.power || held.special) return;
  return nearbyAlly(w,p);
}

export function updateAid(w,input,dt) {
  for (const p of w.players) p.helping=false;
  for (const q of w.players) {
    const a=q.aid;
    if (!a) continue;
    const p=a.helper && helping(w,a.helper,input)===q ? a.helper :
      w.players.find(p=>!p.helping && helping(w,p,input)===q);
    if (a.helper!==p) { a.elapsed=0; a.helper=p; }
    if (!p) continue;
    p.helping=true;
    p.facing=Math.sign(center(q)-center(p)) || p.facing;
    a.elapsed+=dt;
    if (a.elapsed>=.21 && a.elapsed-dt<.21) w.sound('link',center(q));
    if (a.elapsed>=rescueTime-1e-8) {
      p.helping=false;
      w.revive(q);
    }
  }
}
