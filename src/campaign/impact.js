import { attackColors, center, feet } from './techniques.js';
import { state, transform } from './boss-patterns.js';
import { blocked, guarded, open } from './stances.js';

function connect(w,x,y,color,dir,strong=false) {
  w.effect('hit',x,y,color,dir,strong ? .24 : .16);
  w.burst(x,y,color,strong ? 12 : 6,dir);
  w.freeze = Math.max(w.freeze, strong ? .051 : .023);
  w.camera.shake = Math.max(w.camera.shake,strong ? 2.3 : .8);
}

// Se puede rodear al custodio. El Prototipo solo baja la guardia al
// terminar una serie o al recibir una parada perfecta.
export function protectedSide(e,dir) {
  if (e.sentry) return (e.flank || dir!==e.dir) && guarded(e);
  if (e.state === 'recover' || e.state === 'stun') return false;
  return e.kind === 'shield' && dir !== e.dir || e.kind === 'boss' && e.state !== 'down';
}

// En cada rotura el núcleo se cierra y recoloca sus placas. El exceso de
// daño de un combo cooperativo no puede saltarse una fase completa.
function breakPlates(w,e) {
  const threshold=Math.ceil(e.max*(e.phase===1 ? .65 : .3));
  if (e.phase>=3 || e.hp>threshold) return false;
  e.hp=threshold;
  transform(w,e,e.phase+1);
  return true;
}

export function hitEnemy(w,e,p,amount,dir,{
  heavy=false, dive=false, counter=false, breach=false, mark=false, pull=false, auxiliary=false,
}={}) {
  if (e.hp <= 0) return false;
  const x = e.x-dir*e.w*.29, y = e.y-e.h*.55-(e.lift || 0);
  const arenaTarget=e.kind==='boss' || e.kind==='pin';
  if (arenaTarget && !w.duel?.inside.has(p.slot)) return false;
  if (e.kind==='boss' && (!e.engaged || ['turn','wake'].includes(e.state))) return false;
  const rupture=breach && (e.kind==='shield' || e.sentry && protectedSide(e,dir));
  if (e.kind==='pin' && !e.exposed || !counter && !rupture && (!dive || e.kind==='boss') && protectedSide(e,dir)) {
    if (e.sentry) blocked(w,e,p);
    if (e.sentry && e.block>.12) return false;
    e.block = .19;
    e.blockSide=e.flank ? -dir : e.dir;
    const edge=e.sentry ? e.x+e.blockSide*(e.kind==='shield' ? 35 : 25) : x;
    w.effect('block',edge,y,'#ffcd83',dir,.21);
    w.burst(edge,y,'#ffca75',4,-dir);
    w.sound('block',edge);
    return false;
  }
  // La marca es del blanco. También la puede aprovechar otro integrante
  // de la patrulla, pero solo una vez y nunca a través de un blindaje.
  const marked=e.mark>0;
  if (marked) {
    e.mark=0;
    amount+=6;
    w.effect('diagnosis',x,y,attackColors[2],dir,.36);
    w.sound('trigger',x);
  }
  if (mark) {
    e.mark=2;
    if (p.turret) p.turret.wait=Math.min(p.turret.wait,.09);
  }
  if (e.kind==='dummy') e.record(p,amount,{heavy,breach,marked});
  else e.hp=Math.max(0,e.hp-amount);
  if (e.sentry) e.alertUntil=w.t+2.4;
  e.hurt = .16;
  if (!arenaTarget && !auxiliary) {
    const tug=pull && e.kind!=='shield' && Math.abs(center(p)-e.x)>43;
    e.push=dir*(tug ? -168 : rupture ? 219 : heavy ? 115 : 50);
  }
  if (auxiliary && e.hp) w.effect('hit',x,y,attackColors[p.index],dir,.13);
  else connect(w,x,y,attackColors[p.index],dir,heavy || counter || !e.hp);
  if (e.kind==='boss' && breakPlates(w,e)) return true;
  if (!auxiliary || !e.hp) w.sound(!e.hp ? 'collapse' : counter ? 'counter' : heavy ? 'crush' : 'hit',x);
  if (!e.hp) w.disable(e);
  else if (counter || rupture || heavy && ['gun','watch'].includes(e.kind)) {
    // Una parada perfecta interrumpe el ataque, sin encadenar aturdimientos
    // al golpear con el primer toque.
    if (e.kind==='boss') {
      e.queue.length=0;
      state(e,'stun',1.55);
      w.camera.shake=3.6;
      w.sound('deflect',x);
    }
    else {
      if (e.sentry) e.focus=null;
      const duration=counter ? 1.36 : rupture ? 1 : .47;
      if (!e.sentry || !open(e) || e.duration-e.elapsed<duration) {
        Object.assign(e,{state:'stun',elapsed:0,duration});
      }
    }
  }
  return true;
}

// Las minas de vapor y las columnas de luz obligan a moverse.
// Una parada oportuna devuelve el pulso hacia quien lo disparó.
export function hitPlayer(w,p,origin,source=null,shot=null) {
  if (p.dead || p.dash > .017) return false;
  const x = center(p), y = feet(p)-p.h*.5;
  const dir = Math.sign(x-origin) || -p.facing;
  // El escudo de Indar intercepta un impacto dirigido al compañero
  // inmediatamente detrás de él. La ventana es la de la parada normal.
  if (!p.parry && source && w.players.length>1) {
    const guard=w.players.find(q=>!q.dead && q.index===0 && q.parry>0 && q.facing===-dir &&
      (x-center(q))*dir>=0 && Math.abs(x-center(q))<56 && Math.abs(feet(p)-feet(q))<31 &&
      (!w.duel || w.duel.inside.has(q.slot)));
    if (guard) return hitPlayer(w,guard,origin,source,shot);
  }
  if (p.parry > 0 && source) {
    p.parryCd = 0;
    p.riposte = .38;
    p.invuln = .38;
    p.facing=-dir;
    w.sound('parry',x);
    const contact=x-dir*22;
    w.effect('parry',contact,y,'#cffef6',-dir,.34);
    connect(w,contact,y,'#94fff4',-dir,true);
    if (shot) {
      const dx = source.x-x, dy = source.y-source.h*.56-y;
      const speed = 680/Math.max(1,Math.hypot(dx,dy));
      Object.assign(shot,{ x,y,vx:dx*speed,vy:dy*speed,life:.85,owner:p,color:'#affff0',power:36,reflected:true });
    } else {
      hitEnemy(w,source,p,source.kind === 'boss' ? 23 : 25,-dir,{counter:true});
    }
    return true;
  }
  if (p.invuln > 0) return false;
  p.hp--;
  if (shot && source?.sentry && shot.volley===source.series && source.state==='live') source.connected=true;
  if (w.spar) w.spar.hits++;
  if (w.duel?.engaged) w.duel.hits++;
  p.attack = null;
  p.chain = p.buffer = p.parry = p.castBuffer = 0;
  p.hurtTime = .4;
  p.invuln = 1.18;
  p.stun = .18;
  p.vx = dir*192;
  p.vy = -223;
  p.jumping = p.onGround = false;
  w.sound('hurt',x);
  connect(w,x,y,'#ff856e',dir,true);
  if (!p.hp) w.knockOut(p);
  return true;
}
