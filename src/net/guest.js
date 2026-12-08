// Simulación del invitado con predicción local: sus personajes se mueven aquí al instante;
// el resto del mundo viene en las fotos del anfitrión y los efectos sobre sus personajes llegan como "patch".
import { World } from '../game/world.js';
import { updatePlayer } from '../game/player.js';
import { applySnapshot } from './sync.js';
import { Interpolator } from './interp.js';

// Las fotos llegan ~30 veces por segundo: dibujamos 100 ms en el pasado para tener siempre 2-3 muestras entre las que mezclar
export const GUEST_DELAY = 0.1;

export function createGuestWorld(session, level) {
  const world = new World(level, session.roster);
  const own = session.roster.filter(r => session.isMine(r));
  const ownSlots = new Set(own.map(r => r.slot));
  const others = world.players.filter(p => !ownSlots.has(p.slot));
  const playersI = new Interpolator(GUEST_DELAY), entitiesI = new Interpolator(GUEST_DELAY);
  const smooth = () => {   // mis personajes no: esos se simulan aquí y ya son suaves
    playersI.smooth(others, p => p.slot, world.t);
    entitiesI.smooth(world.entities, e => e.id, world.t);
  };
  // Disparar un poder: el proyectil lo crea el anfitrión (así todos ven el mismo)
  world.add = (type, x, y, props) => session.net.toHost({ k: 'shoot', slot: props.owner?.slot });

  return {
    world,
    step(dt, input) {
      if (world.state === 'play') {
        world.platforms = [...world.players, ...world.entities.filter(e => e.frozen > 0)];
        for (const r of own) updatePlayer(world.players[r.slot], input.ctrl(r.device), world, dt);
        session.sendState(world);
      }
      world.updateVisuals(dt);
      smooth();
    },
    snap(d) {
      applySnapshot(world, d, ownSlots);
      for (const p of others) playersI.push(p.slot, world.t, p.x, p.y);
      for (const e of world.entities) entitiesI.push(e.id, world.t, e.x, e.y);
      smooth();   // las entidades llegan como objetos nuevos: darles su posición suavizada antes de dibujar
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
