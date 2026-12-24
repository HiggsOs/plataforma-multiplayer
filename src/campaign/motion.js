import { form } from './forms.js';

// Longitudes en el espacio local del dibujo (unas 200 unidades de alto).
const tau = Math.PI*2;
const clamp = v => Math.max(0, Math.min(1,v));
const mix = (a,b,t) => a + (b-a)*t;
export const heights = [51,47,45,52];

// Se evalúa a 60 Hz con la simulación. La fase depende de la distancia recorrida,
// de modo que detenerse, pausar y cambiar de frecuencia de pantalla no la adelantan.
export function advanceMotion(m, p, index, dt) {
  const speed = Math.min(1, Math.abs(p.vx)/p.char.speed);
  const landed = p.onGround && !m.grounded && m.fall > 0;
  const kick = p.vy < -450 && !p.onGround && !m.grounded && p.vy < m.vy - 300;
  m.land = landed ? clamp(m.fall/590) : Math.max(0,(m.land || 0)-dt*5.6);
  m.kick = kick ? 1 : Math.max(0,(m.kick || 0)-dt*3);
  m.fall = Math.max(0,p.vy);
  m.vy = p.vy;
  m.grounded = p.onGround;
  m.run = mix(m.run || 0,speed,1-Math.exp(-dt*19));
  m.air = mix(m.air || 0,p.onGround ? 0 : 1,1-Math.exp(-dt*24));
  m.phase = ((m.phase || 0) + (p.onGround ? speed*p.char.speed*dt/[123,101,116,128][index] : 0))%1;
  m.wind = mix(m.wind || 0,p.dashing ? 1.3 : speed,1-Math.exp(-dt*7));
  // El extremo de la tela conserva inercia al cambiar de dirección o frenar.
  const gust = m.wind + (m.facing && p.facing!==m.facing ? -.7 : 0);
  m.facing = p.facing;
  m.tailV = ((m.tailV || 0) + (gust-(m.tail || 0))*dt*124)*Math.exp(-dt*12);
  m.tail = (m.tail || 0) + m.tailV*dt;
}

const ease = v => { const t=clamp(v); return t*t*(3-2*t); };
export function actionPose(p) {
  const a = p.attack;
  const fallen = p.dead ? ease((1.14-p.respawnT)*2.6) : 0;
  const hurt = p.dead ? 0 : ease((p.hurtTime || 0)*3);
  const guard = ease((p.parry || 0)*16);
  const use = p.helping && !guard ? 1 : Math.sin(Math.PI*(p.useTime || 0)/.29);
  if (!a) return { pull:0, drive:0, swing:0, guard, fallen, hurt, use };
  const release = ease((a.t-a.start*.56)/(a.start*.44));
  const settle = ease((a.t-a.end)/(a.duration-a.end));
  const pull = ease(a.t/(a.start*.65))*(1-release);
  const drive = release*(1-settle);
  const swing = drive*ease((a.t-a.start+.028)/.102);
  return { pull, drive, swing, guard, fallen, hurt, use };
}

// Pie en apoyo, despegue por detrás y recuperación de la rodilla hacia delante.
function foot(phase) {
  if (phase < .21) return [47-phase*450,0,0];
  const f = (phase-.21)/.79;
  return [-47*Math.cos(Math.PI*f)-24*Math.sin(tau*f),
    44*Math.sin(Math.PI*f)*(1+.33*Math.cos(Math.PI*f)), 1.1*Math.sin(tau*f)*Math.sin(Math.PI*f)];
}

// Cinemática inversa de dos segmentos. La rodilla busca siempre el lado anterior.
export function leg(hipX, hipY, x, y) {
  const angle = Math.atan2(hipX-x,y-hipY);
  const bend = Math.acos(clamp(Math.hypot(x-hipX,y-hipY)/98));
  const thigh = angle-bend, shin = angle+bend;
  const kneeX = hipX-49*Math.sin(thigh), kneeY = hipY+49*Math.cos(thigh);
  return { hipX, hipY, thigh, shin, kneeX, kneeY,
    ankleX: kneeX-49*Math.sin(shin), ankleY: kneeY+49*Math.cos(shin) };
}

export function pose(m, index, t, flags) {
  const {phase,run,air,land,vy,kick,wind} = m;
  const dash = flags.dashing ? 1 : 0, glide = !!flags.gliding;
  const breathe = Math.sin(2.6*t+index*1.7);
  const rise = clamp(.5-vy/860);
  const stride = run*(1-air);
  const weight = [1.2,.88,1.08,.74][index];
  const action = actionPose(flags);
  const { pull,drive,guard,hurt,fallen,use }=action;
  const move=form(flags.attack,index);
  const weightShift=move?.weight ?? 0;
  const shift=(move?.shift ?? 0)*weightShift;
  const cast=flags.attack?.special ? weightShift : 0;
  const dive = !!flags.attack?.dive;
  const seat=ease(flags.seated || 0);
  const crouch=land*land*22*weight+(move ? move.hips*weightShift : pull*14+drive*7)+12*guard+45*fallen+use*11+seat*43;
  const hips = [-100,-99,-92,-105][index]+crouch+dash*12+
    (6+5*Math.cos(phase*tau*2-1.1))*stride+1.4*breathe*(1-stride);
  const rest = flags.wallSliding ? -.23 : [.04,.15,.24,-.05][index]+[.27,.44,.25,.24][index]*run+
    .012*breathe+crouch*.008+.42*dash-(glide ? .26 : 0)-pull*.28+drive*[.87,-.61,.52,.16][index]-
    hurt*.58+fallen*.53+use*.18;
  const lean=move ? mix(rest,move.lean,weightShift) : mix(rest,-.13+breathe*.02,seat);
  const legs = [-1,1].map(side => {
    const [x,lift,rot] = foot((phase+(side<0 ? .5 : 0))%1);
    const forward = side === 1;
    const idle = side*[29,24,31,17][index];
    const reach = flags.wallSliding ? 27 : glide ? -26+side*19 : forward ? 26+10*rise : -32-18*rise;
    const tuck = flags.wallSliding ? (forward ? 29 : 6) : glide ? (forward ? 5 : 23) : forward ? 11+37*rise : 16+11*rise;
    const brace = Math.max(guard,move ? weightShift*(index===1 ? 1-run : 1) : drive,pull,fallen);
    const liftOff=index===1 ? cast*drive : 0;
    const fx = mix(mix(mix(idle,x,run),side*(move?.stance ?? 51),brace),reach-liftOff*23,air);
    const knee=dive ? mix(tuck,index===1 ? (forward ? 0 : 49) : index===3 ? 4 : 51,drive) : tuck;
    const fy = mix(lift*run*(1-brace),mix(knee,forward ? 62 : 10,liftOff),air);
    return { ...leg(side*9+shift,hips,mix(fx,47+9*side,seat),-10-fy),
      tilt: mix(rot*run*(1-brace),forward ? -.2 : .88,air) };
  });
  const swing = Math.cos(tau*phase-.65)*stride;
  const arms = [-1,1].map(side => {
    let angle = -side*.37 + side*swing*1.02 + .24*run + breathe*.034;
    let elbow = -.48-run*.73;
    angle = mix(angle,glide ? side*1.43 : side*(1.07*rise+.42)+.25,air);
    elbow = mix(elbow,glide ? -.43 : -.88,air);
    if (index === 0 && side > 0) { angle = -.17+.1*swing-lean*.72; elbow = -1.17-crouch*.027-.4*dash; }
    if (index === 2 && side > 0) { angle = .04+.18*swing-.38*run; elbow = -1.45; }
    if (index === 3 && side > 0 && !glide) { angle -= .12; elbow -= .83*(1-run); }
    if (dash && side < 0) angle = 1.08;
    if (flags.wallSliding && side < 0) { angle = -1.24; elbow = -.85; }
    const aim = (a,b,amount) => { angle=mix(angle,a,amount); elbow=mix(elbow,b,amount); };
    if (move) {
      const [world,bend]=move.arms[side>0 ? 1 : 0];
      aim(world-lean,bend,weightShift);
    } else if (dive) {
      aim(side>0 ? .74 : -1.51,-1.71,pull);
      if (index===1) aim(side>0 ? 1.72 : 2.09,-.54,drive);
      else if (index===3) aim(-side*1.44-lean,-.31,drive);
      else aim(side>0 ? -lean+.15 : .93,-.31,drive);
    }
    if (side>0) {
      aim(-.66,-1.56,guard);
      aim(-1.41,-.3,use);
    } else {
      aim(-.94,-1.69,guard);
      aim(.27,-1.45,use);
    }
    aim(-.32,-1.04,seat);
    aim(.36*side,-.16,hurt);
    aim(-.92,-.36,fallen);
    return { angle, elbow };
  });
  return { legs, arms, hips, lean, air, run, wind, breathe, kick, glide, dash, rise, t,
    move, shift, cast, ...action };
}
