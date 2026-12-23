import { practice } from '../src/campaign/duels.js';
import { center } from '../src/campaign/techniques.js';
import { move } from '../src/campaign/stances.js';

export const team=(...chars)=>chars.map((char,slot)=>({char,device:['kbL','kbR','pad0','pad1'][slot]}));

export function simulator(w) {
  const prior=new Map();
  return (...commands)=>{
    const input=new Map();
    for (const p of w.players) {
      const held=commands[p.slot] || {}, previous=prior.get(p.device) || {};
      const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,!!held[k] && !previous[k]]));
      input.set(p.device,{held,pressed});
      prior.set(p.device,held);
    }
    w.update(1/60,{ctrl:id=>input.get(id)});
  };
}

// En todos los intentos se busca la misma distancia, mirando al centinela.
// Solo varían las pulsaciones de ataque y el uso de la parada.
export function approach(p,e,range) {
  const dx=e.x-center(p), dir=Math.sign(dx) || 1;
  const shift=dx-dir*range-p.vx*(p.onGround ? .055 : .084);
  if (Math.abs(dx)>=range+12) return {left:shift< -3,right:shift>3};
  return {left:dir===-1 && p.facing!==dir,right:dir===1 && p.facing!==dir};
}

function incoming(w,p,e) {
  if (p.stun || p.parryCd || !p.onGround) return false;
  if (e.kind==='gun') return w.shots.some(s=>!s.owner &&
    (center(p)-s.x)*s.vx>=0 && Math.abs(s.x-center(p))<46);
  const d=(center(p)-e.x)*e.dir;
  if (d< -10) return false;
  const {reach}=move(e);
  return e.state==='aim' && e.duration-e.elapsed<.08 && d<=reach+12 ||
    e.state==='live' && d<=reach+25;
}

export function attempt(kind,char,mode,record=()=>{}) {
  const w=practice(kind,team(char)), tick=simulator(w);
  const e=w.spar.enemy, p=w.players[0];
  const events=new Set(), states=new Set();
  w.onSound=id=>events.add(id);
  const inputs=[];
  while (e.hp && p.hp && inputs.length<1200) {
    const held=mode==='stationary' ? {} : approach(p,e,char===1 ? 120 : 46);
    held.power=mode!=='mash' || inputs.length%6===0;
    if (mode==='parry' && incoming(w,p,e)) {
      held.power=false;
      held.down=true;
    }
    inputs.push(Object.keys(held).filter(k=>held[k]));
    tick(held);
    states.add(e.state);
    record(w,e,p);
  }
  return {w,p,e,events,states,inputs};
}
