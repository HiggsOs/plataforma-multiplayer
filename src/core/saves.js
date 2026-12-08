// Partidas guardadas: 3 ranuras en localStorage, y exportables a archivo.
// Una partida guarda los mundos completados (por nombre) con sus récords; lo desbloqueado se deduce de eso.
const KEY = 'pmaker.saves';
export const SLOTS = 3;

const storage = () => globalThis.localStorage;
const readAll = () => { try { return JSON.parse(storage().getItem(KEY)) ?? []; } catch { return []; } };
const writeAll = a => storage().setItem(KEY, JSON.stringify(a));

export const Saves = {
  all: () => { const a = readAll(); return Array.from({ length: SLOTS }, (_, i) => a[i] ?? null); },
  get: i => Saves.all()[i],
  put(i, save) { const a = Saves.all(); a[i] = { ...save, updated: Date.now() }; writeAll(a); return a[i]; },
  remove(i) { const a = Saves.all(); a[i] = null; writeAll(a); },
};

export const newSave = () => ({ version: 1, cleared: {}, created: Date.now() });

// Un mundo está desbloqueado si es el primero o si se completó el anterior.
export const isUnlocked = (save, worlds, i) => i === 0 || !!save.cleared[worlds[i - 1]?.name];
export const clearedCount = (save, worlds) => worlds.filter(w => save.cleared[w.name]).length;
export const bestCoins = save => Object.values(save.cleared).reduce((n, c) => n + c.coins, 0);

// Guarda el resultado de un mundo, quedándose con el mejor tiempo, más monedas y menos muertes.
export function recordClear(save, name, { time, coins, total, deaths }) {
  const prev = save.cleared[name];
  save.cleared[name] = {
    time: Math.min(time, prev?.time ?? Infinity),
    coins: Math.max(coins, prev?.coins ?? 0),
    deaths: Math.min(deaths, prev?.deaths ?? Infinity),
    total,
  };
  return save;
}

// Valida un archivo de partida importado (no confiar en su contenido).
export function parseSave(text) {
  const s = JSON.parse(text);
  if (!s || typeof s.cleared !== 'object' || Array.isArray(s.cleared)) throw new Error('No es una partida de PMaker');
  const cleared = {};
  for (const [name, c] of Object.entries(s.cleared)) {
    const n = k => Number.isFinite(+c?.[k]) ? +c[k] : 0;
    cleared[String(name)] = { time: n('time'), coins: n('coins'), deaths: n('deaths'), total: n('total') };
  }
  return { version: 1, cleared, created: Number(s.created) || Date.now() };
}
