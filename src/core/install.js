// App instalable (PWA): registra el service worker y ofrece el botón "Instalar".
// Chrome/Edge/Android avisan con 'beforeinstallprompt'; en iPhone/iPad se instala desde Compartir → "Agregar a inicio".
let deferred = null;
export const install = {
  onChange: null,
  get standalone() { return matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone === true; },
  get isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); },
  // ¿Mostramos el botón?
  get available() { return !this.standalone && (!!deferred || this.isIOS); },
  async prompt() {
    if (!deferred) return 'ios';
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null; this.onChange?.();
    return outcome;
  },
};

// Instalada en un celular: pantalla completa y horizontal al primer toque (y de nuevo si se pierde,
// por ejemplo al volver de otra app). Se pide desde el juego y no en el manifest porque algunos Android
// (Xiaomi) cierran la app al abrirla si el manifest fuerza pantalla completa u orientación.
const touch = () => matchMedia('(pointer: coarse)').matches;
addEventListener('pointerdown', () => {
  if (!install.standalone || !touch() || document.fullscreenElement || !document.documentElement.requestFullscreen) return;
  document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    .then(() => screen.orientation?.lock?.('landscape'))
    .catch(() => { /* el sistema no lo permite: se juega igual */ });
}, { capture: true });

addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; install.onChange?.(); });
addEventListener('appinstalled', () => { deferred = null; install.onChange?.(); });

if ('serviceWorker' in navigator && isSecureContext) {
  addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('sw.js');
      const sw = reg.active ?? reg.installing ?? reg.waiting;
      const files = [location.href.split('#')[0], ...performance.getEntriesByType('resource').map(r => r.name)];
      const send = () => sw.postMessage({ cache: files });
      if (sw.state === 'activated') send(); else sw.addEventListener('statechange', () => sw.state === 'activated' && send());
    } catch { /* sin service worker: el juego funciona igual, sólo no se instala sin internet */ }
  });
}
