// Poderes recogibles (registro de datos). Distintos de las habilidades del personaje:
// se obtienen en el mundo, se usan con el botón PODER y se pierden al recibir daño.
//   gravity / maxFall: modifican la física mientras tienes el poder
//   shoot: tipo de proyectil (entidad) que se dispara con PODER
export const POWERS = {
  fire: { label: 'Fuego', icon: '🔥', color: '#ff6b35', shoot: 'fireball', cooldown: 0.3, maxShots: 2 },
  ice: { label: 'Hielo', icon: '❄', color: '#74c0fc', shoot: 'iceball', cooldown: 0.45, maxShots: 1 },
  moon: { label: 'Luna', icon: '🌙', color: '#d0bfff', gravity: 0.4, maxFall: 320 },
};

export function updatePower(p, c, w, dt, baseGravity, baseMaxFall) {
  const pw = POWERS[p.power];
  p.gravity = baseGravity * (pw?.gravity ?? 1);
  p.maxFall = pw?.maxFall ?? baseMaxFall;
  p.powerCd = (p.powerCd ?? 0) - dt;
  if (!pw?.shoot || !c.pressed.power || p.powerCd > 0) return;
  if (w.entities.filter(e => e.owner === p).length >= pw.maxShots) return;
  p.powerCd = pw.cooldown;
  w.add(pw.shoot, p.x + p.w / 2 + p.facing * 12, p.y + p.h / 2, { dir: p.facing, owner: p });
}
