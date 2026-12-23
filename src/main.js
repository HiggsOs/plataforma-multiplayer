import { Input } from './core/input.js';
import { decodeLevel } from './core/storage.js';
import { MenuScene } from './scenes/menu.js';
import { CampaignScene } from './campaign/scene.js';
import { LobbyScene } from './scenes/lobby.js';
import { PlayScene } from './scenes/play.js';
import { EditorScene } from './scenes/editor.js';
import { WorldsScene } from './scenes/worlds.js';
import { OnlineScene } from './scenes/online.js';
import { RoomScene } from './scenes/room.js';
import { NetClientScene } from './scenes/netplay.js';

// Las escenas se piden por nombre: ninguna escena importa a otra (sin dependencias circulares).
const SCENES = { menu: MenuScene, campaign: CampaignScene, worlds: WorldsScene, lobby: LobbyScene, play: PlayScene, editor: EditorScene,
  online: OnlineScene, room: RoomScene, netclient: NetClientScene };

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const view = { w: 0, h: 0, dpr: 1 };

const app = {
  canvas, ctx, view, scene: null,
  input: new Input(document.getElementById('touch')),
  session: { players: [] },             // jugadores unidos: [{ device, char }]
  go(name, opts) {
    this.scene?.exit?.();
    this.ui(); this.input.showTouch(false);
    this.scene = SCENES[name](opts);
    this.scene.enter?.(this);
  },
  ui(...els) { document.getElementById('ui').replaceChildren(...els.filter(Boolean)); },
};

function resize() {
  view.dpr = Math.min(devicePixelRatio || 1, 2);
  view.w = innerWidth; view.h = innerHeight;
  canvas.width = view.w * view.dpr; canvas.height = view.h * view.dpr;
}
addEventListener('resize', resize);
resize();
canvas.addEventListener('contextmenu', e => e.preventDefault());

// Bucle de paso fijo (60 Hz) para que la física sea igual en cualquier pantalla
const STEP = 1 / 60;
let acc = 0, last = performance.now();
function frame(now) {
  acc = Math.min(acc + (now - last) / 1000, 0.25); last = now;
  while (acc >= STEP) { app.input.poll(); app.scene?.update?.(STEP); acc -= STEP; }
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.clearRect(0, 0, view.w, view.h);
  view.inset = app.input.touchInsets();
  app.scene?.render?.(ctx, view);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ¿Abrieron un enlace compartido?  index.html#lvl=...
const code = location.hash.match(/lvl=([\w-]+)/)?.[1];
const shared = code && await decodeLevel(code).catch(() => null);
// ¿Llegó por una invitación a una sala?  index.html?room=CODIGO
const room = new URLSearchParams(location.search).get('room');
if (room) app.go('online', { code: room });
else if (location.hash==='#campana') app.go('campaign');
else if (location.hash==='#practica') app.go('campaign',{ duels:true,training:true });
else if (location.hash==='#centinelas') app.go('campaign',{ duels:true,patrols:true });
else if (location.hash==='#duelos') app.go('campaign',{ duels:true });
else app.go('menu', { shared });
