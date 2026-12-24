import { T } from '../game/tiles.js';

export const floorY = 10*T;
export const arenas = {
  witness: { name:'El Testigo', left:97*T, right:117*T, start:97.4*T, center:107*T, end:2.05 },
  boss: { name:'El Prototipo', left:74*T, right:98*T, start:76*T, center:86*T, end:2.35 },
};

// Cada fila es una fase. Solo la última acción de una serie abre el núcleo.
// Una parada perfecta de la embestida rompe la serie antes de tiempo.
export const series = {
  witness: [
    [['grasp','pull'], ['sweep','grasp'], ['pull','sweep']],
    [['sweep','grasp','pull'], ['pull','sweep'], ['grasp','sweep']],
  ],
  boss: [
    [['beam'], ['lunge'], ['slam']],
    [['rain','lunge'], ['slam','beam'], ['beam','rain']],
    [['iris','rain','slam'], ['beam','lunge','slam'], ['rain','slam','lunge']],
  ],
};

// El desafío redistribuye los descansos entre series sin subir la vida.
// La última parada puede ahorrar un ataque completo.
export const expertSeries = {
  witness: [
    [['grasp','pull'], ['sweep','grasp'], ['pull','sweep']],
    [['sweep','grasp','pull'], ['pull','sweep','grasp'], ['grasp','pull','sweep']],
  ],
  boss: [
    [['beam','rain'], ['slam','lunge'], ['rain','beam','slam']],
    [['rain','beam','lunge'], ['slam','rain','beam'], ['beam','slam','lunge']],
    [['iris','rain','slam','beam'], ['rain','iris','lunge','slam'], ['slam','beam','rain','lunge']],
  ],
};

export const moves = {
  grasp: { prepare:1.04, active:.55, cue:'talons', hit:'rend' },
  pull:  { prepare:1.64, active:.39, cue:'witness', hit:'vacuum' },
  sweep: { prepare:.94, active:.99, cue:'undertow', hit:'ripple' },
  beam:  { prepare:1.01, active:.34, cue:'beamAim', hit:'beam' },
  lunge: { prepare:1.16, active:.49, cue:'charge', hit:'lunge' },
  slam:  { prepare:1.26, active:1.26, cue:'launchHammer', hit:'shockwave' },
  rain:  { prepare:1.02, active:.62, cue:'five', hit:'rain' },
  iris:  { prepare:1.82, active:.52, cue:'forge', hit:'ignition' },
};

export const unit = t => Math.max(0,Math.min(1,t));
export const progressOf = b => unit(b.elapsed/b.duration);
export const rebounds = b => b.expert && b.state==='live' && b.move==='sweep' && b.elapsed>=moves.sweep.active;
export const bounceDelay = .23;
export function curve(t,start=0,end=1) {
  const u=unit((t-start)/(end-start));
  return u*u*(3-2*u);
}

// El custodio de la baliza enseña la misma carrera que el Prototipo.
// Tanto el arranque como el punto de frenado quedan fijados desde el aviso.
export function aimLunge(e,x) {
  if (x-e.left<6*T) e.dir=-1;
  else if (e.right-x<6*T) e.dir=1;
  const limit=v=>Math.max(e.left,Math.min(e.right,v));
  e.fromX=e.x;
  e.launchX=limit(x-e.dir*7.3*T);
  e.targetX=limit(x+e.dir*3*T);
}

export function advanceLunge(e,f) {
  if (e.state==='aim') {
    const step=curve(f,.03,.54);
    e.x=e.fromX+(e.launchX-e.fromX)*step;
    e.lift=Math.sin(step*Math.PI)*37;
  } else if (e.state==='live') {
    e.lift=0;
    e.x=e.launchX+(e.targetX-e.launchX)*curve(f,0,.93);
  }
}

export function lungeZone(e,left=-Infinity,right=Infinity) {
  const active=e.state==='live';
  const front=(active ? e.x : e.targetX)+e.dir*55;
  const back=(active ? e.x : e.launchX)-e.dir*18;
  return {x0:Math.max(left,Math.min(front,back)),x1:Math.min(right,Math.max(front,back)),
    y0:floorY-65,y1:floorY,active,amount:progressOf(e)};
}

export function state(b,name,duration) {
  b.state=name;
  b.elapsed=0;
  b.duration=duration;
  b.regions=[];
}

export function transform(w,b,phase) {
  b.phase=phase;
  b.pattern=0;
  b.queue=[];
  state(b,'turn',b.kind==='boss' ? 1.63 : 1.25);
  w.camera.shake=3.1;
  const y=b.kind==='boss' ? floorY-70 : b.y;
  w.sound(b.kind==='boss' ? 'shatter' : 'sever',b.x,phase);
  w.burst(b.x,y,b.kind==='boss' ? '#ffab6e' : '#acbaff',19);
  w.effect('ring',b.x,y,'#fff2b8',1,.64);
}

// Regiones en coordenadas del mundo. Las usa tanto la detección de impactos
// como el dibujo. Cuando el aviso termina, sus bordes siguen en el mismo sitio.
export function attackRegions(b) {
  const aim=b.state==='aim', live=b.state==='live';
  if (!aim && !live) return [];
  const {left,right,center}=arenas[b.kind], y=floorY;
  const f=progressOf(b);
  const rect=(x0,x1,y0,y1,active=live,amount=f) => ({x0,x1,y0,y1,active,amount});
  const lane=(x,r,delay,hold) => {
    const age=(aim ? b.elapsed-b.duration : b.elapsed)-delay;
    if (age>=hold) return [];
    const u=age<0 ? unit(1+age/(b.windup+delay)) : age/hold;
    return [rect(x-r,x+r,-4*T,y,age>=0,u)];
  };
  switch (b.move) {
    case 'grasp':
      return b.columns.flatMap((x,i)=>lane(x,31,i*.21,.32));
    case 'pull': {
      const r=((b.phase===1 ? 4.25 : 5.1)+(b.expert ? 1.13 : 0))*T;
      return [rect(center-r,center+r,-4*T,y)];
    }
    case 'sweep': {
      const outbound=unit(b.elapsed/moves.sweep.active);
      const returning=unit((b.elapsed-moves.sweep.active-bounceDelay)/moves.sweep.active);
      const distance=b.expert ? (outbound-returning)*10*T : 11*T*f;
      return [-1,1].map(side=>{
        const x=center+side*distance;
        const x0=aim ? (side<0 ? left : center) : x-16;
        const x1=aim ? (side<0 ? center : right) : x+16;
        return rect(x0,x1,b.targetY-16,b.targetY+16);
      });
    }
    case 'beam':
      // El haz nace entre las mordazas del cañón. Cruzar a la espalda funciona.
      return [rect(b.dir<0 ? left : b.x-5,b.dir<0 ? b.x+5 : right,b.targetY-9,b.targetY+9)];
    case 'lunge': return [lungeZone(b,left,right)];
    case 'slam': {
      const impact=rect(b.targetX-69,b.targetX+69,y-165,y);
      if (aim) return [impact];
      const waves=b.elapsed<.19 ? [impact] : [];
      for (const side of [-1,1]) {
        const x=b.x+side*(33+b.elapsed*455);
        if (x>=left-14 && x<=right+14) waves.push(rect(x-15,x+15,y-29,y));
      }
      return waves;
    }
    case 'rain':
      return b.columns.flatMap((x,i)=>lane(x,17,i*.085,.27));
    case 'iris': {
      const gap=b.expert ? 51 : 66;
      return [rect(left,b.targetX-gap,-4*T,y),rect(b.targetX+gap,right,-4*T,y)];
    }
    default: return [];
  }
}
