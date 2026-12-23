import { T } from '../game/tiles.js';
import { createMission } from './story.js';
import { center, feet, kits } from './techniques.js';

// Una copia de la plataforma interior, aislada del progreso, con el mismo
// suelo, controles y resolución de impactos que una partida normal.
export function training(players) {
  const w=createMission({step:'clock'},players);
  const home=6.55*T;
  const dummy={kind:'dummy',step:'clock',x:home,home,y:10*T,w:36,h:56,hp:1,max:1,
    left:2*T,right:9.7*T,dir:-1,elapsed:0,block:0,hurt:0,push:0,stride:0,
    state:'idle',duration:1,hits:0,total:0,window:0,
    record(p,amount,{heavy,breach,marked}) {
      this.total=this.window>0 ? this.total+amount : amount;
      this.hits=this.window>0 ? this.hits+1 : 1;
      this.window=1.3;
      if (p.slot!==0 || !this.pending || w.t>=this.until) return;
      const landed=[breach,heavy,marked,heavy && !p.field][p.index];
      if (landed) {
        this.pending=false;
        this.completed=this.until=w.t+1.12;
      }
    }};
  w.training=w.camera.training=dummy;
  w.onMove=(p,a)=>{
    if (p.slot!==0 || w.t<dummy.completed) return;
    const keys=kits[p.index].keys;
    const button=a.dive ? 'dive' : a.special ? 'special' : 'hit';
    const link=w.t<dummy.until ? dummy.link : 0;
    const next=button===keys[link] ? link+1 : +(button===keys[0]);
    const end=next===keys.length;
    const finish=[a.linked,a.sky,dummy.mark,p.field][p.index];
    dummy.link=end && !finish ? 0 : next;
    dummy.until=w.t+(end ? 1.12 : .77);
    dummy.pending=end && !!finish;
  };
  w.enemies=[dummy];
  w.vents=[];
  w.spawn={x:home-53,y:10*T};
  for (const p of w.players) {
    w.spawnFighter(p);
    const side=p.slot%2 ? 1 : -1;
    p.x=home+side*(53+Math.floor(p.slot/2)*32)-p.w/2;
    p.facing=-side;
    p.invuln=0;
  }
  w.camera.follow(w.players,w.level,0,true);
  return w;
}

// Demostración de selección. Solo envía pulsaciones a la simulación,
// incluidos el retroceso, las pausas y el apuntado de las armas.
export function study(index) {
  const w=training([{char:index,device:'kbL'}]);
  const p=w.players[0];
  const startX=center(p), startY=feet(p);
  let previous={}, used=false;
  function update(dt) {
    const chain=p.chain && p.combo===(index===2 ? 2 : 1);
    const special=!used && (index===3 || chain && p.attack?.released);
    const power=w.t>.14 && w.t<[.48,.98,.94,1.28][index];
    const held={power,special};
    if (w.t>.14) {
      if (special) used=true;
      w.update(dt,{ctrl:()=>({held,pressed:{power:power&&!previous.power,special:special&&!previous.special}})});
      previous=held;
    } else w.update(dt,{ctrl:()=>({held:{},pressed:{}})});
  }
  return {w,p,startX,startY,update};
}
