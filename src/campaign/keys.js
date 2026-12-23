// Nombres de las acciones compartidas con PMaker dentro de la campaña.
const maps = {
  kbL: ['A D','Espacio','E','Shift','S','Q'],
  kbR: ['← →','↑',',','Shift der.','↓','M'],
  touch: ['◀ ▶','↑','✦','»','◇','◆'],
  pad: ['← →','A','B','X','↓','Y'],
};
export function controls(device) {
  const [move,jump,hit,dash,down,special]=maps[device] ?? maps.pad;
  return { move,jump,hit,dash,down,special };
}
