import { drawPlayer } from './android.js';
import { drawEnemy } from './machines.js';
import { drawWitness } from './witness.js';
import { duelBackdrop, duelLens } from './arena.js';
import { drawBossDanger } from './boss-effects.js';
import { drawDanger, drawSignals, drawTrails, drawEffects, drawFighterAura, drawVents, drawAid } from './effects.js';
import { backdrop, horizon, silhouettes, atmosphere } from './backdrop.js';
import { deck, foreground } from './deck.js';
import { props, carried } from './props.js';
import { drawHUD } from './hud.js';
import { drawDrones } from './rescue.js';
import { glow, ink } from './paint.js';
import { drawField, drawTurret, drawMark } from './technique-art.js';
import { interior } from './interiors.js';
import { instruments } from './instruments.js';

export function drawMission(ctx,view,world,scenery,hud) {
  const cam=world.camera;
  if (cam.vw!==view.w || cam.vh!==view.h || cam.inset!==view.inset) {
    Object.assign(cam,{vw:view.w,vh:view.h,inset:view.inset});
    const alive=world.players.filter(p=>!p.dead);
    cam.follow(alive.length ? alive : world.players,world.level,0,true);
  }
  ctx.save();
  ctx.lineCap='round';
  ctx.lineJoin='round';
  backdrop(ctx,view,world);
  const rendered=!world.room && scenery?.draw(ctx,view,cam,world.progress,world.fxTime,world.launch);
  ctx.save();
  cam.apply(ctx,view);
  if (world.room) interior(ctx,world);
  else {
    if (!rendered) silhouettes(ctx,world);
    horizon(ctx,world);
    duelBackdrop(ctx,world);
    deck(ctx,world);
    drawBossDanger(ctx,world,true);
    if (world.witness && cam.worldRect().x1>94*32) drawWitness(ctx,world);
    props(ctx,world);
  }
  instruments(ctx,world);
  for (const p of world.players) if (p.field) drawField(ctx,p.field);
  if (!world.room) drawDrones(ctx,world);
  drawVents(ctx,world);
  drawDanger(ctx,world);
  drawBossDanger(ctx,world);
  const {x0,x1}=cam.worldRect();
  for (const e of world.enemies) if (e.x>x0-120 && e.x<x1+120) {
    drawEnemy(ctx,e,world.fxTime,!world.spar);
    drawMark(ctx,e,world.fxTime);
  }
  for (const p of world.players) {
    drawTrails(ctx,p);
    const b=world.boss;
    if (b?.engaged && Math.abs(p.x+p.w/2-b.x)<122 && p.y+p.h>b.y-b.lift-b.h-20) {
      // Separar el contorno del operativo de los pistones en los golpes cortos.
      glow(ctx,p.x+p.w/2,p.y+p.h*.55,43,ink,.79);
    }
    drawPlayer(ctx,p,p.index,world.fxTime,world.players.length>1);
    if (p.turret) drawTurret(ctx,p.turret);
    drawFighterAura(ctx,p,world.fxTime);
  }
  carried(ctx,world);
  for (const p of world.players) if (p.aid) drawAid(ctx,p,world.fxTime);
  drawEffects(ctx,world);
  drawSignals(ctx,world);
  foreground(ctx,world);
  ctx.restore();
  atmosphere(ctx,view,world);
  duelLens(ctx,view,world);
  if (hud) drawHUD(ctx,view,world);
  if (world.transit) {
    const k=1-Math.abs(world.transit.t/.24-1);
    ctx.globalAlpha=Math.min(1,Math.max(0,k*1.38));
    ctx.fillStyle=ink;
    ctx.fillRect(0,0,view.w,view.h);
  }
  ctx.restore();
}
