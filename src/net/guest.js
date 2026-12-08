// Simulación del invitado con predicción local: sus personajes se mueven aquí al instante;
// el resto del mundo viene en las fotos del anfitrión y los efectos sobre sus personajes llegan como "patch".
import { World } from '../game/world.js';
import { ENTITIES } from '../game/entities.js';
import { updatePlayer } from '../game/player.js';
import { applySnapshot } from './sync.js';
import { Interpolator } from './interp.js';
import { OWN_FIELDS, fresh } from './session.js';

export function createGuestWorld(session, level) {
  const world = new World(level, session.roster);
  const own = session.roster.filter(r => session.isMine(r));
  const ownSlots = new Set(own.map(r => r.slot));
  const others = world.players.filter(p => !ownSlots.has(p.slot));
  const last = new Map();     // hora del último mensaje aplicado (foto y cada personaje)
  const direct = new Set();   // personajes ajenos cuyo estado llega directo de su máquina ('me'): la foto no los toca
  const skip = new Set(ownSlots);
  const playersI = new Interpolator(), entitiesI = new Interpolator();
  // Las plataformas móviles no se interpolan: cada máquina las calcula con su reloj (clock), que sigue al del anfitrión
  const timed = e => ENTITIES[e.type].at, interpolated = () => world.entities.filter(e => !timed(e));
  let clock = null;
  const smooth = () => {   // mis personajes no: esos se simulan aquí y ya son suaves
    playersI.smooth(others, p => p.slot, world.t);
    entitiesI.smooth(interpolated(), e => e.id, world.t);
  };
  // Disparar un poder: el proyectil lo crea el anfitrión (así todos ven el mismo)
  world.add = (type, x, y, props) => session.net.toHost({ k: 'shoot', slot: props.owner?.slot });
  // Golpear un interruptor: lo cambia el anfitrión (llega en la foto). Pausa corta para no mandarlo dos veces
  world.toggleColors = () => { if (world.switchCd > 0) return; world.switchCd = 0.25; session.net.toHost({ k: 'switch' }); };

  return {
    world,
    step(dt, input) {
      if (world.state === 'play') {
        clock ??= world.time;
        const movers = world.entities.filter(timed), mine = own.map(r => world.players[r.slot]);
        movers.forEach(e => ENTITIES[e.type].at(e, clock));   // donde las ve esta máquina (la foto trae la del anfitrión)
        world.platforms = world.bodies();
        world.switchCd -= dt;
        for (const r of own) updatePlayer(world.players[r.slot], input.ctrl(r.device), world, dt);
        world.applyColors();
        clock += dt;
        movers.forEach(e => ENTITIES[e.type].move(e, world, clock, mine));   // y lleva a mis personajes
        session.sendState(world);
      }
      world.updateVisuals(dt);
      smooth();
    },
    snap(d) {
      if (!fresh(last, 'snap', d.ts)) return;   // una foto vieja que llegó tarde: ya se aplicó una más nueva
      applySnapshot(world, d, skip);
      if (clock == null || Math.abs(world.time - clock) > 0.5) clock = world.time;   // reloj de las plataformas:
      else clock += (world.time - clock) * 0.1;                                       // sigue suave al del anfitrión
      world.entities.filter(timed).forEach(e => ENTITIES[e.type].at(e, clock));   // dibujarlas donde las ve esta máquina
      for (const p of others) if (!direct.has(p.slot)) playersI.push(p.slot, p.x, p.y, world.t, d.ts, 'host');
      for (const e of interpolated()) entitiesI.push(e.id, e.x, e.y, world.t, d.ts, 'host');
      smooth();   // las entidades llegan como objetos nuevos: darles su posición suavizada antes de dibujar
    },
    // Estado de otro personaje, directo de la máquina que lo simula (ya validado por la sesión)
    me({ slot, ts, s }, from) {
      const p = world.players[slot];
      if (!p || ownSlots.has(slot) || !fresh(last, slot, ts)) return;
      direct.add(slot); skip.add(slot);
      OWN_FIELDS.forEach((f, i) => { p[f] = s[i]; });
      playersI.push(slot, p.x, p.y, world.t, ts, 'p' + slot);
    },
    patch({ slot, patch }) {
      const p = ownSlots.has(slot) && world.players[slot];
      if (!p || !patch) return;
      const { hurt, ...rest } = patch;
      Object.assign(p, rest);
      if (hurt) world.hurt(p, hurt === 2);
    },
  };
}
