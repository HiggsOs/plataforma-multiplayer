import { T } from '../game/tiles.js';
import { center, feet } from './techniques.js';
import { hitPlayer } from './impact.js';
import { has } from './districts.js';

const powered=(c,save)=>(!c.on || has(save,c.on)) && !has(save,c.off) && !has(save,c.circuit);

export function createCoils(plan,save) {
  return (plan.coils || []).map(c=>{
    const v={...c,circuit:plan.circuit,x:c.x*T,y:c.y*T,elapsed:0,duration:1};
    v.state=powered(v,save) ? 'idle' : 'off';
    return v;
  });
}

// La onda solo alcanza el suelo. La columna también cubre un salto corto.
// El dibujo, la señal previa y el contacto usan los mismos límites.
export function coilZones(c) {
  if (!c.wave) return [{left:-14,right:14,height:74}];
  const live=c.state==='live';
  const edge=live ? 19+70*Math.min(1,c.elapsed/c.duration) : 89;
  const tail=live ? Math.max(0,edge-30) : 0;
  return [{left:-edge,right:-tail,height:27},{left:tail,right:edge,height:27}];
}

function set(c,state,duration=1) {
  c.state=state;
  c.elapsed=0;
  c.duration=duration;
}

export function updateCoils(w,dt) {
  for (const c of w.coils) {
    if (!powered(c,w.progress)) {
      if (c.state!=='off') {
        set(c,'off');
        w.effect('ring',c.x,c.y-9,'#83ffed',1,.48);
        w.sound('vent',c.x);
      }
      continue;
    }
    c.elapsed+=dt;
    if (c.state==='off' || c.state==='cool' && c.elapsed>=c.duration) set(c,'idle');
    if (c.state==='idle') {
      if (!w.players.some(p=>!p.dead && Math.abs(center(p)-c.x)<T*6.35 &&
          Math.abs(feet(p)-c.y)<T*3.4)) continue;
      set(c,'aim',c.wave ? .76 : .85);
      w.sound('capacitor',c.x);
    } else if (c.state==='aim' && c.elapsed>=c.duration) {
      set(c,'live',c.wave ? .44 : .67);
      w.sound(c.wave ? 'ripple' : 'discharge',c.x);
    } else if (c.state==='live' && c.elapsed>=c.duration) set(c,'cool',1.62);
    if (c.state!=='live') continue;
    const zones=coilZones(c);
    for (const p of w.players) {
      const dx=center(p)-c.x, r=p.w*.38;
      if (p.dead || p.y+4>=c.y) continue;
      if (zones.some(z=>dx+r>z.left && dx-r<z.right && feet(p)-1>c.y-z.height)) hitPlayer(w,p,c.x);
    }
  }
}
