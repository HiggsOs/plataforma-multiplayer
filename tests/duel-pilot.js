// Piloto para las pruebas. Solo usa botones de un jugador y observa las
// señales de la pelea. No altera el mundo ni crea puntos de daño.
import { center, feet } from '../src/campaign/combat.js';
import { arenas, floorY, rebounds } from '../src/campaign/boss-patterns.js';

export function pilot() {
  let jump=0;
  return (w,p)=>{
    const b=w.duel, x=center(p), y=feet(p);
    const ghost=b.kind==='witness', remaining=b.duration-b.elapsed;
    const aim=b.state==='aim', live=b.state==='live', active=aim || live;
    const e=ghost ? w.enemies.find(q=>q.kind==='pin' && q.hp) : b;
    if (!e || !e.hp || p.dead) return {};
    const dx=e.x-x, dir=Math.sign(dx)||1;
    const steer=goal=>{
      const dist=goal-x-p.vx*(p.onGround ? .055 : .084);
      return {right:dist>3,left:dist< -3};
    };
    const toward=()=>({left:dir<0 && p.facing!==dir,right:dir>0 && p.facing!==dir});
    const exposed=ghost ? e.exposed : ['recover','stun'].includes(b.state);
    let keys={};
    if (ghost) {
      const side=e.y===floorY ? -1 : 1;
      const high=side===1 && y>e.y+8;
      const goal=e.x+side*40;
      keys=steer(goal);
      if (high && p.onGround && Math.abs(x-e.x)<112) jump=27;
      if (active && b.move==='grasp') {
        // Sal del haz por el lado que conserve el apoyo en la pasarela.
        const zone=b.regions.find(z=>goal>z.x0-12 && goal<z.x1+12);
        if (zone) {
          const mid=(zone.x0+zone.x1)/2;
          keys=steer(mid+(mid<e.x ? 54 : -54));
        }
      } else if (aim && b.move==='pull') {
        keys=steer(goal+side*18);
      } else if (live && b.move==='sweep' && p.onGround && !jump) {
        const wave=b.regions[side<0 ? 0 : 1];
        const dist=(x-(wave.x0+wave.x1)*.5)*side*(rebounds(b) ? -1 : 1);
        if (dist>0 && dist<77 && Math.abs(y-b.targetY)<50) jump=20;
      } else if (exposed && !high && Math.abs(dx)<57) {
        keys={...toward(),power:true};
      }
      if (side===-1 && p.onGround && p.ground?.oneway && !(live && b.move==='sweep')) {
        keys={down:true,jump:true};
      }
    } else {
      keys=Math.abs(dx)>55 ? steer(b.x-dir*44) : toward();
      if (exposed && Math.abs(dx)<(p.index===1 ? 135 : 82)) keys.power=true;
      if (active && b.move==='iris') keys=steer(b.targetX);
      if (active && b.move==='rain') {
        const danger=b.columns.find(v=>Math.abs(v-x)<37);
        keys=danger===undefined ? {} : steer(danger+(danger<b.x ? 49 : -49));
      }
      if (aim && b.move==='beam' && remaining<.16 && p.onGround && b.targetY>y-54) jump=30;
      if (active && b.move==='slam') {
        const side=b.targetX<arenas.boss.center ? 1 : -1;
        if (aim || b.elapsed<.27) keys=steer(b.targetX+side*101);
        if (aim && remaining<.15 && p.onGround && y>floorY-30) jump=29;
      }
      if (active && b.move==='lunge') keys={};
      if (b.move==='lunge' && p.onGround && !p.stun && !p.parryCd) {
        if (aim && remaining<.09 && Math.abs(dx)<=68 || live && Math.abs(dx)<92) {
          keys.down=true;
        }
      }
    }
    if (jump>0) { keys.jump=true; jump--; }
    return keys;
  };
}

// Crea secuencias reproducibles para la sala local y el navegador. Los
// participantes deciden y pulsan por separado, incluso durante una pausa de impacto.
export function driveDuel(w,observe=()=>{}) {
  const players=w.players.map(()=>pilot()), prev=w.players.map(()=>({}));
  for (let i=0;i<5400 && !w.request && !w.resetPending;i++) {
    const commands=new Map(w.players.map((p,j)=>{
      const held=players[j](w,p);
      const pressed=Object.fromEntries(Object.keys(held).map(k=>[k,!!held[k]&&!prev[j][k]]));
      prev[j]=held;
      return [p.device,{held,pressed}];
    }));
    w.update(1/60,{ctrl:key=>commands.get(key)});
    observe(w,commands,i);
  }
}
