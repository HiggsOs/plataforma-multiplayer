import { updatePlayer } from '../game/player.js';
import { advanceMotion } from './motion.js';
import { attackColors, canCast, center, feet, kits, strike, technique } from './techniques.js';
import { hitEnemy } from './impact.js';
import { closeField, deploy, openField, pulse } from './devices.js';
import { evades, guarded, move, flankZone } from './stances.js';
import { nearbyAlly } from './aid.js';

export { center, feet, clamp, strike, attackColors } from './techniques.js';
export { hitPlayer, hitEnemy, protectedSide } from './impact.js';
export { updateShots } from './devices.js';
export const health=5;

export function resetFighter(p) {
  Object.assign(p, { hp:p.capacity, aid:null, helping:false, refuge:null, attack:null, combo:0, chain:0, buffer:0, parry:0,
    specialCd:0, castBuffer:0, hitFirst:false, field:null, turret:null, flash:0, lastMove:null,
    parryCd:0, stun:0, riposte:0, hurtTime:0, useTime:0, stepCd:0, dashCd:0, dash:0, respite:0,
    dashReady:true, dashing:false, jumping:false, wallSliding:false, gliding:false,
    onGround:true, wasGround:true, baseY:feet(p), motion:{}, lastSafe:0, trail:[], queued:{} });
  advanceMotion(p.motion,p,p.index,0);
}

function release(w,p,a) {
  const x=center(p), y=feet(p), kit=kits[p.index];
  a.released=true;
  // La secuencia solo avanza al soltar el golpe. Esquivar durante la
  // preparación no permite saltarse dos ataques para obtener un remate.
  p.lastMove=a.special ? kit.name : a.dive ? kit.aerial : kit.blows[a.combo];
  p.flash=.48;
  w.onMove?.(p,a);
  if (p.riposte>0 && a.power) { a.power+=7; p.riposte=0; }
  if (a.special) {
    p.specialCd=kit.cd;
    p.chain=0;
    w.sound(kit.cue,x,+a.linked);
    if (p.index===0) {
      if (a.linked) a.power+=7;
      w.effect('thrust',x,y-p.h*.5,kit.color,a.dir,.33,{linked:a.linked});
    } else if (p.index===1) {
      p.ab.doubleJump.left=0;
      p.ab.jump.coyote=0;
      if (a.linked) { p.combo=1; p.chain=.68; }
      w.effect('lift',x,y,kit.color,a.dir,.36);
    } else if (p.index===2) deploy(w,p,a.dir);
    else openField(w,p,a);
  } else if (a.dive) {
    p.chain=0;
    w.sound('dive',x,p.index);
  } else {
    p.combo=a.combo;
    p.chain=a.duration-a.start+.34;
    if (p.index===1) pulse(w,p,a,a.combo===1 ? a.power-5 : a.power,a.combo===1 ? -4 : 0);
    else {
      w.sound(['bash',null,'wrench','gravity'][p.index],x,a.combo);
      w.effect('swing',x,y-p.h*.52,kit.color,a.dir,a.combo===2 ? .27 : .195,
        {combo:a.combo,reach:a.reach,index:p.index});
    }
    if (p.index===3 && a.combo===2 && p.field &&
        (p.field.x-x)*a.dir>=-8 && Math.hypot(p.field.x-x,p.field.y-y+p.h*.52)<=a.reach+14) {
      closeField(w,p,true);
    }
  }
}

// Cada caída prepara una respuesta distinta: onda de choque, disparo
// en el rebote, marca para la torreta o atracción hacia el aterrizaje.
function landDive(w,p,a,enemy) {
  const x=center(p), y=feet(p), kit=kits[p.index];
  const radius=[69,30,36,91][p.index];
  w.effect('plunge',x,y,kit.color,a.dir,.37,{index:p.index,radius});
  if (p.index===0 || p.index===3) {
    const gravity=p.index===3;
    for (const e of w.enemies) {
      const dx=e.x-x;
      if (e===enemy || !e.hp || !w.active(e) || Math.abs(dx)>radius+e.w/2 ||
          Math.abs(e.y-e.h*.5-(e.lift || 0)-y)>e.h*.5+18) continue;
      hitEnemy(w,e,p,gravity ? 6 : 10,Math.sign(dx) || a.dir,{pull:gravity,heavy:!gravity});
    }
    if (gravity && p.field && Math.hypot(p.field.x-x,p.field.y-y)<radius) closeField(w,p,true);
    w.sound(gravity ? 'bend' : 'bunker',x);
  }
  if (enemy) {
    if (p.index===1) { p.combo=1; p.chain=.64; }
    p.vy=-kit.rebound;
    p.dashReady=true;
    p.onGround=p.jumping=false;
    w.sound('spring',x);
  }
  p.attack=null;
}

function attackTargets(w,p,a) {
  if (!a.released) release(w,p,a);
  const x=center(p), y=feet(p);
  if (!a.dive && p.index===1) {
    const frame=Math.round((a.t-a.start)*60);
    if (a.special && (frame===3 || frame===9)) pulse(w,p,a,Math.floor(a.power/2),frame===3 ? 3 : -3);
    if (a.combo===1 && frame===3) pulse(w,p,a,5,4);
    return;
  }
  if (a.special && p.index!==0) return;
  const spin=p.index===2 && a.combo===2 || p.index===3 && a.combo===1;
  for (const e of w.enemies) {
    if (!e.hp || a.hit.has(e) || !w.active(e)) continue;
    const dx=(e.x-x)*a.dir, base=e.y-(e.lift || 0);
    if (a.dive) {
      if (Math.abs(dx)>e.w*.5+a.reach || base-e.h>y+26 || base<y-4) continue;
    } else if (dx< -e.w*.5-(spin ? a.reach*.8 : 3) ||
      dx>a.reach+e.w*.5 || base<y-p.h-6 || base-e.h>y-3) continue;
    if (!a.dive && !(a.special && a.linked) && evades(e,Math.sign(e.x-x) || a.dir)) continue;
    a.hit.add(e);
    const finisher=!a.dive && a.combo===2;
    hitEnemy(w,e,p,a.power,Math.sign(e.x-x) || a.dir,{
      heavy:finisher || a.dive || a.special, dive:a.dive, breach:a.special && a.linked,
      mark:(finisher || a.dive) && p.index===2, pull:finisher && p.index===3,
    });
    if (a.special) {
      a.contact=true;
      p.vx=0;
    }
    if (a.dive) return landDive(w,p,a,e);
  }
  if (a.dive && p.onGround) landDive(w,p,a,null);
}

// El ariete se detiene al dar en el blanco. El impulso de Kaiku se dirige
// con el eje horizontal y se frena al final para poder apuntar al descender.
function propel(p,a) {
  if (p.index===0) {
    p.vx=a.contact ? 0 : a.dir*480;
  } else if (p.index===1) {
    const f=(a.t-a.start)/(a.end-a.start);
    p.jumping=false;
    p.vy=-525+f*505;
    p.vx=a.axis*294*(1-f*f);
  } else p.vx*=.56;
}

// Una parada válida tiene prioridad sobre espejos, consolas y salidas.
// La interacción sigue disponible en la recuperación, incluso en combate.
function incoming(w,p) {
  const x=center(p), y=feet(p);
  return w.shots.some(s=>{
    if (s.owner || !s.vx) return false;
    const time=(x-s.x)/s.vx, at=s.y+s.vy*time;
    return time>=0 && time<=.24 && at>p.y-8 && at<y+8;
  }) || w.enemies.some(e=>{
    if (!e.hp || !e.sentry || !w.active(e) || Math.abs(e.y-y)>54) return false;
    if (e.state!=='live' && !(e.state==='aim' && e.duration-e.elapsed<=.22)) return false;
    const dx=(x-e.x)*e.dir;
    if (e.flank) return Math.abs(dx)<flankZone(e,x-e.x).outer+10;
    if (e.ram) return dx>=-18 && (x-e.targetX)*e.dir<move(e).reach;
    if (e.kind==='gun') return dx>=-8 && dx<77;
    const spec=move(e);
    return dx>=-10 && dx<spec.reach+spec.travel;
  });
}

function intent(w,p,held,pressed,stepping) {
  const axis=held.right ? 1 : held.left ? -1 : 0;
  const dir=axis || p.facing;
  if (p.stun || p.dash || p.useTime) return;
  if (pressed.down && !stepping && !nearbyAlly(w,p) && !incoming(w,p) && w.use(p)) {
    p.attack=null;
    p.useTime=.29;
    p.castBuffer=p.buffer=0;
  } else if (pressed.dash && p.dashReady && !p.dashCd) {
    p.dash=.15;
    p.dashCd=.56;
    p.dashReady=false;
    p.facing=dir;
    p.attack=null;
    p.parry=0;
    w.sound('dash',center(p));
  } else if (pressed.down && p.onGround && !stepping && !p.parryCd) {
    p.attack=null;
    p.parry=.2;
    p.parryCd=.58;
    p.facing=dir;
    w.sound('guard',center(p));
  } else if (!p.parry || p.riposte) {
    // La técnica puede sustituir la recuperación de un golpe, nunca su
    // contacto. Mantener ataque continúa el combo, mantener especial no.
    const a=p.attack;
    const recover=a && a.t>=a.end-1e-8 && !a.dive;
    // Al pulsar de nuevo tras un contacto ligero se puede adelantar
    // el siguiente golpe. Mantener el botón respeta la cadencia completa.
    const quick=recover && a.combo<2 && p.buffer && (a.hit.size || p.index===1);
    const follow=recover && a.special && (p.index===1 || p.index===3 && p.buffer);
    if (p.castBuffer && canCast(p) && (!a || recover && !a.special) && !(quick && p.hitFirst)) {
      const linked=!!(p.chain && p.combo===1 || p.index===0 && p.riposte);
      p.attack=technique(p.index,dir,linked);
      p.attack.axis=axis;
      p.facing=dir;
      p.castBuffer=p.parry=p.buffer=0;
    } else if ((!a || follow || quick) && (p.buffer || held.power)) {
      const combo=p.chain ? (p.combo+1)%3 : 0;
      p.facing=dir;
      p.attack=strike(p.index,combo,held.down && !p.onGround,dir);
      if (a?.linked && combo===2 && !p.attack.dive) {
        p.attack.sky=true;
        p.attack.power+=4;
      }
      p.buffer=p.parry=0;
    }
  }
}

// Una guardia plantada frena al que camina contra ella. Solo se recorta el
// paso de este fotograma, sin arrastrar al jugador hacia una pared o un foso.
function stopAtGuard(w,p,lastX) {
  for (const e of w.enemies) {
    if (!e.sentry || !w.active(e) || !guarded(e) || e.state==='dodge' ||
        Math.abs(feet(p)-e.y)>12 || (p.x-lastX)*e.dir>=0) continue;
    const before=(lastX+p.w/2-e.x)*e.dir;
    const space=(p.w+e.w)*.5;
    if (before<=0 || (center(p)-e.x)*e.dir>=space) continue;
    p.x=e.x+Math.min(space,before)*e.dir-p.w/2;
    p.vx=0;
  }
}

export function updateFighter(w,p,c,dt) {
  if (p.dead) {
    if (p.aid) {
      p.respawnT=Math.max(.5,p.respawnT-dt);
      advanceMotion(p.motion,p,p.index,dt);
      return;
    }
    p.respawnT-=dt;
    if (p.respawnT<=0) w.revive(p);
    return;
  }
  const {held}=c;
  const pressed={...c.pressed,...p.queued};
  p.queued={};
  for (const key of ['chain','buffer','castBuffer','specialCd','flash','parry','parryCd','stun','riposte','hurtTime','useTime','dashCd','dash']) {
    p[key]=Math.max(0,p[key]-dt);
  }
  if (pressed.special) {
    p.castBuffer=.24;
    p.hitFirst=!!p.buffer;
  }
  if (pressed.power) p.buffer=p.attack?.special && p.index===1 ? .31 : .21;
  if (p.attack && (p.attack.t+=dt)>=p.attack.duration-1e-8) p.attack=null;
  const stepping=p.onGround && held.down && pressed.jump && p.ground?.oneway;
  intent(w,p,held,pressed,stepping);

  const lastX=p.x, lastY=feet(p), lastVy=p.vy, wasGround=p.onGround;
  const a=p.attack, active=a && a.t>=a.start-1e-8 && a.t<a.end-1e-8;
  const casting=a?.special && a.t<a.end-1e-8;
  const locked=p.stun || p.dash || p.useTime || p.parry || casting;
  const dive=active && a.dive;
  if (a?.special && p.index===0 && !a.braked && a.t>=a.end-1e-8) {
    p.vx=0;
    a.braked=true;
  }
  if (p.dash) {
    p.vx=p.facing*624;
    p.vy=0;
    p.trail.push({x:center(p),y:lastY,dir:p.facing,life:.17});
  } else if (p.parry || p.useTime || casting && !active) p.vx*=.58;
  else if (dive) {
    p.vy=kits[p.index].plunge;
    p.vx*=p.index===1 ? .9 : .67;
  }
  else if (active && a.special) propel(p,a);
  else if (active && p.onGround && p.index!==1) p.vx*=.5;
  if (locked || active && (dive || p.index!==1)) p.lockT=Math.max(p.lockT,dt*2);
  if (locked && p.ab.jump) p.ab.jump.buffer=0;

  const ctrl={held:{...held,down:!!stepping,jump:held.jump && !stepping && !dive},
    pressed:{jump:pressed.jump && !locked && !stepping}};
  updatePlayer(p,ctrl,w,dt);
  if (p.dead) return;
  if (wasGround && p.onGround && !p.dash) stopAtGuard(w,p,lastX);
  p.dashing=p.dash>0;
  if (a) p.facing=a.dir;
  if (p.onGround) {
    if (!p.dash) p.dashReady=true;
    p.baseY=feet(p);
    if (!wasGround && lastVy>190) {
      w.effect('land',center(p),feet(p),'#d1f6ef',1,.24);
      w.sound('land',center(p));
    }
  } else if (p.vy< -450 && p.vy<lastVy-300 && !casting) {
    w.sound(wasGround ? 'jump' : 'spring',center(p));
    w.effect(wasGround ? 'land' : 'ring',center(p),lastY,attackColors[p.index],1,.25);
  }
  if (active) attackTargets(w,p,a);
  const phase=p.motion.phase;
  advanceMotion(p.motion,p,p.index,dt);
  if (p.onGround && !locked && Math.abs(p.vx)>92 && (p.motion.phase<phase || phase<.5 && p.motion.phase>=.5)) {
    w.sound('step',center(p),p.index);
  }
  for (const q of p.trail) q.life-=dt;
  if (p.trail.length) p.trail=p.trail.filter(q=>q.life>0);
}
