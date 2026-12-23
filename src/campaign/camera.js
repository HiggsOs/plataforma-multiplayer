import { Camera } from '../game/camera.js';
import { T } from '../game/tiles.js';
import { arenas, floorY, progressOf } from './boss-patterns.js';

const clamp = (v, low, high) => Math.max(low, Math.min(v,high));

// Un salto corto no arrastra el horizonte. Al subir a la pasarela se
// reencuadra desde el último suelo, con margen para la cabeza en el ápice.
export class HarborCamera extends Camera {
  quiet = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  clock = 0;
  apply(ctx,view) {
    const [sx,sy]=this.center();
    const j=this.quiet ? 0 : this.shake*.42;
    const x=this.x+j*Math.sin(97*this.clock), y=this.y+j*Math.cos(121*this.clock);
    const z=this.zoom*view.dpr;
    ctx.setTransform(z,0,0,z,sx*view.dpr-x*z,sy*view.dpr-y*z);
  }
  safe() {
    const portrait = this.vh > this.vw;
    const bottom = Math.min(this.inset?.b || 0, this.vh*(portrait ? .35 : .17));
    return { l: 0, t: 0, w: this.vw, h: this.vh - bottom };
  }
  follow(targets, level, dt, snap = false) {
    if (!targets.length) return;
    this.clock+=dt;
    const {w,h} = this.safe();
    const xs = targets.map(p => p.x+p.w/2);
    // El jugador debe ver cómo se enclava el cañón incluso en vertical.
    const patrol=!this.training && this.sentries?.length>0;
    if (patrol) for (const e of this.sentries) xs.push(e.x);
    if (this.training) xs.push(this.training.x);
    const feet = targets.map(p => p.y+p.h);
    if (this.training) feet.push(this.training.y);
    const left = Math.min(...xs), right = Math.max(...xs);
    // El zoom de práctica es más cercano. Anticipar seis fotogramas de
    // ascenso mantiene el visor de Kaiku dentro del cuadro al volver a saltar.
    const predicted=this.training ? targets.map(p=>p.y+p.h+Math.min(0,(p.vy || 0)*.1+10)) : [];
    const top = Math.min(...feet,...predicted), bottom = Math.max(...feet);
    const floor = Math.min(...targets.map(p => p.baseY ?? p.y+p.h));
    const portrait = w<h;
    const b=this.duel, room=b && arenas[b.kind];
    const rival=b && (b.kind==='boss' ? b.x : room.center);
    const reach=b && (Math.max(right,rival)-Math.min(left,rival))/T;
    const framing=room && (portrait ? Math.max(13,reach+7) : (room.right-room.left)/T+1.2);
    const cinematic=b && !this.quiet && ['wake','turn','down','stun'].includes(b.state);
    const close=cinematic && b.kind==='boss' && !portrait;
    const pulse=cinematic ? Math.sin(progressOf(b)*Math.PI)**2 : 0;
    const push=close ? pulse*(b.state==='stun' ? .075 : .16) : 0;
    const margin=close ? 0 : pulse*.85;
    const span = this.training ? 8 : b ? framing*(1-push)+margin : portrait ? 11.6 : 15.4;
    const rows = this.training ? 6.3 : this.high ? 12.5 : b ? 12.6*(1-push)+margin : 10;
    const base = Math.min(h/(T*rows),w/(T*span));
    const z = Math.min(base, w/(right-left+T*(this.training ? 4.7 : 7.5)),h/(bottom-top+T*5));
    const k = v => snap ? 1 : 1-Math.exp(-dt*v);
    this.zoom += (z-this.zoom)*k(z < this.zoom ? 8 : 3.8);
    const hw = w/(this.zoom*2), hh = h/(this.zoom*2);
    const lead = b || this.training || patrol ? 0 : (targets[0].facing || 1)*T*(portrait ? .75 : 1.28);
    this.lead = (this.lead || 0) + (lead-(this.lead || 0))*k(3.5);
    const middle = (left+right)/2;
    const focus = b ? clamp(portrait ? (middle+rival)/2 : room.center+push*3*(rival-room.center),
      right-hw+T*1.7,left+hw-T*1.7) : middle+this.lead;
    const x = clamp(focus,hw-T*.48,level.w*T-hw+T*.48);
    const baseY = b ? floorY : floor;
    const y = clamp(Math.min(baseY-hh*.43,top+hh-T*3.4),bottom-hh*.66,(level.h-2.6)*T-hh*.37);
    this.x += (x-this.x)*k(7.8);
    this.y += (y-this.y)*k(5.5);
    this.shake = Math.max(0,this.shake-dt*21);
  }
}
