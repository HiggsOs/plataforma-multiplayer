import { center, clamp } from './techniques.js';
import { moves } from './boss-patterns.js';

// Solo el ataque a dos flancos protege la espalda. Cada impacto frontal
// carga una respuesta según el movimiento que la máquina haya visto.
export const sentinels = {
  watch: {
    name:'Garra', hint:keys=>'Salta y pulsa '+keys.down+' + '+keys.hit+' sobre la pinza.',
    sight:183, reach:90, speed:83, retreat:49, slide:.3, guard:.37,
    normal:  { wind:.54, time:.20, travel:35, reach:65, height:40, rest:.94 },
    counter: { wind:.42, time:.28, travel:96, reach:61, height:37, rest:1.14 },
    flank:   { wind:.55, time:.34, travel:0, reach:98, height:49, rest:.93 },
  },
  gun: {
    name:'Tirador', hint:keys=>'Pulsa '+keys.down+' al llegar el primer disparo.',
    sight:304, reach:288, speed:48, retreat:73, slide:.34, guard:.26,
    normal:  { wind:.95, speed:305, rest:1.16 },
    counter: { wind:.66, speed:354, rest:1.36 },
    flank:   { wind:.68, time:.32, travel:0, reach:172, height:44, rest:1.08 },
  },
  shield: {
    name:'Custodio', hint:keys=>'Usa '+keys.dash+' al cerrarse el círculo y golpea por detrás.',
    sight:222, reach:176, speed:46, retreat:31, slide:.32, guard:.24,
    normal:  { wind:.82, time:.56, travel:183, reach:41, height:48, rest:1.43 },
    counter: { wind:.54, time:.25, travel:72, reach:64, height:45, rest:1.23 },
    flank:   { wind:.74, time:.44, travel:0, reach:128, height:32, rest:1.12 },
    lunge:   { wind:moves.lunge.prepare, time:moves.lunge.active, reach:55, height:65, rest:1.4 },
  },
};

export const phaseTime = e => Math.min(1,e.elapsed/e.duration);
export const danger = e => e.state==='aim' || e.state==='live';
export const open = e => e.state==='recover' || e.state==='stun';
export const move = e => sentinels[e.kind][e.flank ? 'flank' : e.ram ? 'lunge' : e.retort ? 'counter' : 'normal'];
// La pinza se extiende, el tirador descarga su bobina y el pistón levanta
// dos ondas rasantes. Las mismas cotas se usan para el aviso y el contacto.
export function flankZone(e,side) {
  const spec=move(e), {height}=spec;
  const edge=side<0 ? e.x-e.wallLeft : e.wallRight-e.x;
  const reach=Math.min(spec.reach,edge);
  const f=e.state==='live' ? phaseTime(e) : 1;
  if (e.kind==='shield') {
    const outer=Math.min(reach,32+(spec.reach-32)*f);
    return {inner:Math.max(0,outer-37),outer,height};
  }
  return {inner:0,outer:e.kind==='watch' ? Math.min(reach,spec.reach*(.54+2.5*f)) : reach,height};
}
export const span = (e,dx) => clamp(e.x+dx*e.dir,e.left,e.right)-e.x;
export function extension(e) {
  const f=phaseTime(e);
  return e.state==='live' ? Math.min(1,f*4.2,(1.12-f)*4.4) : 0;
}
export function reach(e) {
  const {reach}=move(e);
  const extra=e.kind==='shield' ? (e.retort ? 26 : 0) : 22;
  return reach-extra*(1-extension(e));
}

export function change(e,state,duration) {
  Object.assign(e,{state,elapsed:0,duration});
}

export function guarded(e) {
  if (open(e) || !e.hp) return false;
  if (e.flank) return true;
  if (e.kind==='shield') return true;
  if (e.state==='idle') return false;
  // Solo la garra levanta la pinza al preparar el tajo normal.
  return e.kind!=='watch' || e.state!=='aim' || e.retort || phaseTime(e)<.42;
}

// Tramo central de la retirada. Un proyectil conserva su trayectoria.
// Los pies se desplazan de verdad, incluso durante los fotogramas sin evasión.
export function evades(e,dir) {
  if (e.state!=='dodge' || e.dir===dir) return false;
  const f=phaseTime(e);
  return f>=.18 && f<.73;
}

export function blocked(w,e,p) {
  if (e.flank || e.ram) return;
  if (e.state==='guard' || e.state==='dodge' || e.state==='aim' && phaseTime(e)<.42) {
    if (!e.retort && e.focus===p && !e.respond) {
      // A distancia el custodio mantiene la carga larga. El pistón corto
      // se reserva para los golpes que puede devolver sin salir del andén.
      if (e.kind==='shield') {
        const {travel,reach}=sentinels.shield.counter;
        if (Math.abs(center(p)-e.x)>travel+reach-8) return;
      }
      e.respond=true;
      w.sound('latch',e.x);
    }
  }
}

// Los apoyos del cañón se enclavan antes de disparar. Ambos pulsos
// recorren la misma recta, incluso si el jugador cambia de altura.
export const secondPulse=.29;
export const lockTime=.48;
export const range=384;
export function barrel(e) {
  const a=clamp(Math.atan2(e.targetY-e.y+28,Math.abs(e.targetX-e.x)), -1.08,.57);
  const ux=Math.cos(a)*e.dir, uy=Math.sin(a);
  return {x:e.x+ux*24,y:e.y-28+uy*24,ux,uy};
}
