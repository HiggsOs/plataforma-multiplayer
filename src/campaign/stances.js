import { center, clamp } from './techniques.js';

// El blindaje solo cubre el lado que mira la máquina. Un impacto frontal
// carga UNA respuesta. Ni las teclas ni los botones entran en la decisión.
export const sentinels = {
  watch: {
    name:'Garra', hint:keys=>'Salta y pulsa '+keys.down+' + '+keys.hit+' sobre la pinza.',
    sight:183, reach:90, speed:83, retreat:49, slide:.3, guard:.37,
    normal:  { wind:.54, time:.20, travel:35, reach:65, height:40, rest:.94 },
    counter: { wind:.42, time:.28, travel:96, reach:61, height:37, rest:1.14 },
  },
  gun: {
    name:'Tirador', hint:keys=>'Pulsa '+keys.down+' al llegar el primer disparo.',
    sight:304, reach:288, speed:48, retreat:73, slide:.34, guard:.26,
    normal:  { wind:.95, speed:305, rest:1.16 },
    counter: { wind:.66, speed:354, rest:1.36 },
  },
  shield: {
    name:'Custodio', hint:keys=>'Cruza la carga con '+keys.dash+' y golpea por detrás.',
    sight:222, reach:176, speed:46, retreat:31, slide:.32, guard:.24,
    normal:  { wind:.82, time:.56, travel:183, reach:41, height:48, rest:1.43 },
    counter: { wind:.54, time:.25, travel:72, reach:64, height:45, rest:1.23 },
  },
};

export const phaseTime = e => Math.min(1,e.elapsed/e.duration);
export const danger = e => e.state==='aim' || e.state==='live';
export const open = e => e.state==='recover' || e.state==='stun';
export const move = e => sentinels[e.kind][e.retort ? 'counter' : 'normal'];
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
