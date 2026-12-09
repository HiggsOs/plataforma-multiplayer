// Registro de entidades. Cada tipo: create(x, y, tileDef, rot), update?(e, world, dt), touch?(e, player, world), draw(ctx, e, t)
// Enemigos: además hit(e, world, 'fire'|'ice') para recibir proyectiles.
import { T, plank } from './tiles.js';
import { moveBody, overlap, nudge } from './physics.js';
import { POWERS } from './powers.js';
import { setOrbAbility, ABILITIES } from './abilities.js';

const box = (x, y, w, h) => ({ x, y, w, h });
const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]];   // rotación 0-3 → dirección (derecha, abajo, izquierda, arriba)
const center = e => [e.x + e.w / 2, e.y + e.h / 2];
const ORB_COLORS = { doubleJump: '#cc5de8', wallJump: '#20c997', glide: '#fab005', dash: '#ff922b' };

// Un proyectil golpea al primer enemigo que toque (los enemigos definen hit(e, world, tipo))
function hitEnemies(shot, w, kind) {
  const target = w.entities.find(o => !o.dead && !o.hidden && ENTITIES[o.type].hit && overlap(shot, o));   // hidden: topo bajo tierra
  if (!target) return;
  ENTITIES[target.type].hit(target, w, kind);
  shot.dead = true;
}

// Comportamiento común de enemigos (se mezcla con ...ENEMY): pisarlos, romperlos con dash/aplastar, fuego y hielo.
const ENEMY = {
  touch(e, p, w) {
    if (e.frozen > 0) return (p.dashing || p.pounding) && ENEMY.hit(e, w, 'fire');   // bloque de hielo: se rompe con dash/aplastar
    const g = p.gdir ?? 1;   // con gravedad invertida se pisa desde abajo
    const stomp = p.vy * g > 0 && (g > 0 ? p.prevBottom <= e.y + 10 : p.prevTop >= e.y + e.h - 10);
    if (!(stomp || p.dashing || p.pounding)) return w.hurt(p);
    e.dead = true; w.burst(e.x + e.w / 2, e.y + e.h / 2, '#e64980', 12);
    if (stomp && !p.pounding) { p.vy = -475 * g; p.jumping = false; }
  },
  hit(e, w, kind) {
    if (kind === 'ice') { e.frozen = 5; w.burst(e.x + e.w / 2, e.y + e.h / 2, '#a5d8ff', 10); }
    else { e.dead = true; w.burst(e.x + e.w / 2, e.y + e.h / 2, '#ff6b35', 12); }
  },
};
const drawFrozen = (ctx, e) => {   // capa de hielo; parpadea cuando está por descongelarse
  if (!(e.frozen > 0)) return;
  ctx.globalAlpha = e.frozen < 1.2 && Math.floor(e.frozen * 10) % 2 ? .35 : .75;
  ctx.fillStyle = '#a5d8ff'; ctx.fillRect(e.x - 3, e.y - 3, e.w + 6, e.h + 6); ctx.globalAlpha = 1;
};

const drawPick = ctx => {   // pico del topo, centrado en el origen
  ctx.fillStyle = '#a9744f'; ctx.fillRect(-1.5, -8, 3, 16);   // mango
  ctx.fillStyle = '#adb5bd'; ctx.beginPath(); ctx.moveTo(-9, -6); ctx.quadraticCurveTo(0, -11, 9, -6); ctx.lineTo(0, -8); ctx.fill();   // cabeza curva
};

const flagPole = (ctx, e) => { ctx.fillStyle = '#dee2e6'; ctx.fillRect(e.x + 2, e.y, 4, e.h); };

export const ENTITIES = {
  coin: {
    create: (x, y) => box(x + 8, y + 8, 16, 16),
    touch(e, p, w) { e.dead = true; w.coins++; w.burst(e.x + 8, e.y + 8, '#ffd43b', 6); },
    draw(ctx, e, t) {
      ctx.fillStyle = '#ffd43b'; ctx.beginPath();
      ctx.ellipse(e.x + 8, e.y + 8, 8 * Math.abs(Math.cos(t * 3 + e.x * .05)) + 1, 8, 0, 0, Math.PI * 2); ctx.fill();
    },
  },

  orb: {
    create: (x, y, def) => ({ ...box(x + 6, y + 6, 20, 20), ability: def.ability }),
    touch(e, p, w) {
      const old = setOrbAbility(p, e.ability);
      if (old === false) return;   // ya la tenía: el orbe queda para otro jugador
      e.dead = true; w.burst(e.x + 10, e.y + 10, ORB_COLORS[e.ability], 14);
      w.say(`P${p.slot + 1} ${old ? `cambió ${ABILITIES[old].label} por` : 'aprendió:'} ${ABILITIES[e.ability].label}`);
    },
    draw(ctx, e, t) {
      const r = 9 + Math.sin(t * 4) * 1.5;
      ctx.fillStyle = ORB_COLORS[e.ability] ?? '#fff'; ctx.beginPath(); ctx.arc(e.x + 10, e.y + 10, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x + 10, e.y + 10, r + 4, t * 3, t * 3 + 4); ctx.stroke(); ctx.lineWidth = 1;
    },
  },

  checkpoint: {
    create: (x, y) => ({ ...box(x + 10, y - T, 12, T * 2), on: false }),
    touch(e, p, w) {
      if (e.on) return;
      w.entities.forEach(o => { if (o.type === 'checkpoint') o.on = false; });
      e.on = true; w.spawn = { x: e.x + e.w / 2, y: e.y + e.h };
      w.burst(e.x + 6, e.y + 8, '#51cf66', 12); w.say('¡Checkpoint!');
    },
    draw(ctx, e) {
      flagPole(ctx, e);
      ctx.fillStyle = e.on ? '#51cf66' : '#868e96'; ctx.beginPath();
      ctx.moveTo(e.x + 6, e.y + 2); ctx.lineTo(e.x + 26, e.y + 10); ctx.lineTo(e.x + 6, e.y + 18); ctx.fill();
    },
  },

  goal: {
    create: (x, y) => ({ ...box(x + 4, y - T, 24, T * 2), sides: {} }),
    touch(e, p, w) { w.win(p); },
    update(e, w) {   // cruzar la línea del mástil a CUALQUIER altura también cuenta (p. ej. saltando con luna)
      const pole = e.x + 4;
      for (const p of w.players) {
        if (p.dead) { delete e.sides[p.slot]; continue; }   // al reaparecer no cuenta como cruce
        const side = Math.sign(p.x + p.w / 2 - pole) || 1, prev = e.sides[p.slot];
        e.sides[p.slot] = side;
        if (prev !== undefined && prev !== side) return w.win(p);
      }
    },
    draw(ctx, e) {
      flagPole(ctx, e);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#212529' : '#f8f9fa'; ctx.fillRect(e.x + 6 + i * 5, e.y + 2 + j * 5, 5, 5);
      }
    },
  },

  walker: {
    create: (x, y, def) => ({ ...box(x + 3, y + 8, 26, 24), vx: 0, vy: 0, dir: def?.dir ?? -1, gravity: 2000, maxFall: 900 }),
    update(e, w, dt) {
      if (e.frozen > 0) { e.frozen -= dt; e.vx = 0; return moveBody(e, w, dt); }
      e.vx = e.dir * 70;
      moveBody(e, w, dt);
      if (e.hitWall) e.dir *= -1;
      else if (e.onGround && !w.level.standable(e.dir > 0 ? e.x + e.w + 2 : e.x - 2, e.y + e.h + 2)) e.dir *= -1;
      if (e.y > w.level.h * T + 64) e.dead = true;
    },
    ...ENEMY,
    draw(ctx, e) {
      ctx.fillStyle = '#e64980'; ctx.fillRect(e.x, e.y, e.w, e.h - 4);
      ctx.fillStyle = '#862e9c'; ctx.fillRect(e.x + 2, e.y + e.h - 6, 8, 6); ctx.fillRect(e.x + e.w - 10, e.y + e.h - 6, 8, 6);
      const ex = e.x + e.w / 2 + e.dir * 4;
      ctx.fillStyle = '#fff'; ctx.fillRect(ex - 8, e.y + 6, 6, 6); ctx.fillRect(ex + 2, e.y + 6, 6, 6);
      ctx.fillStyle = '#000'; ctx.fillRect(ex - 6 + e.dir * 2, e.y + 8, 3, 3); ctx.fillRect(ex + 4 + e.dir * 2, e.y + 8, 3, 3);
      drawFrozen(ctx, e);
    },
  },

  // Plataforma móvil: se puede pisar desde arriba (y desde abajo con gravedad invertida) y lleva a quien va encima.
  // Va y vuelve en la dirección de su rotación entre los bloques sólidos que encuentra. Su posición es una función
  // del tiempo (at), así cada máquina en línea la calcula igual sin esperar a las fotos del anfitrión.
  mover: {
    SPEED: 70, H: 12, platform: true,
    create: (x, y, def, rot = 0) => ({ ...box(x, y, T, 12), ox: x, oy: y, dir: [...DIRS[rot]], back: 0, fwd: 0, rot }),
    join(e, x, y, rot) { return e.rot === rot && e.oy === y && e.ox + e.w === x && (e.w += T, true); },   // M seguidas: una más larga
    init(e, w) {   // recorrido: cuánto puede avanzar y retroceder hasta un bloque sólido
      const L = w.level, tx0 = e.ox / T, ty = e.oy / T, n = e.w / T, [dx, dy] = e.dir;
      const free = (s) => {   // cuántos tiles libres hay en el sentido s (1 adelante, -1 atrás)
        let k = 0;
        for (;;) {
          const i = k + 1;
          const cells = dx ? [[s * dx > 0 ? tx0 + n - 1 + i : tx0 - i, ty]] : Array.from({ length: n }, (_, j) => [tx0 + j, ty + s * dy * i]);
          if (cells.some(([x, y]) => L.def(x, y).solid)) return [k, true];
          if (!dx && (cells[0][1] < 0 || cells[0][1] >= L.h)) return [k, false];   // borde del mundo (arriba o abajo)
          k++;
        }
      };
      const reach = s => {   // en píxeles; subiendo deja una fila libre para quien va encima; bajando apoya en el bloque
        const [k, wall] = free(s), up = dy * s < 0, down = dy * s > 0;
        return up ? Math.max(0, k - 1) * T : down && wall ? (k + 1) * T - e.h : k * T;
      };
      e.fwd = reach(1); e.back = reach(-1);
    },
    at(e, time) {   // posición en el instante time (va y vuelve: empieza avanzando desde su lugar)
      const len = e.fwd + e.back;
      let s = 0;
      if (len > 0) { const u = (time * ENTITIES.mover.SPEED + e.back) % (2 * len); s = (u < len ? u : 2 * len - u) - e.back; }
      e.x = e.ox + e.dir[0] * s; e.y = e.oy + e.dir[1] * s;
    },
    // Mueve la plataforma a su posición en `time` y lleva con ella a los cuerpos de `riders` que están parados encima
    move(e, w, time, riders) {
      const x0 = e.x, y0 = e.y;
      ENTITIES.mover.at(e, time);
      const dx = e.x - x0, dy = e.y - y0;
      e.vx = dx; e.vy = dy;
      if (!dx && !dy) return;
      for (const p of riders) {
        if (p.dead || !p.onGround || p.standOn !== e.id) continue;
        nudge(p, w.level, dx, 0);
        const g = p.gdir ?? 1, y = g > 0 ? e.y - p.h : e.y + e.h;
        nudge(p, w.level, 0, y - p.y);
      }
    },
    update(e, w) { ENTITIES.mover.move(e, w, w.time, w.players.filter(p => !p.remote)); },   // los invitados se llevan en su máquina
    draw(ctx, e) {
      plank(ctx, e.x, e.y, e.w);
      const d = e.dir[0] ? Math.sign(e.vx) * e.dir[0] : Math.sign(e.vy) * e.dir[1];
      if (!d) return;
      const [dx, dy] = e.dir.map(v => v * d), cx = e.x + e.w / 2, cy = e.y + 6;   // flechita: hacia dónde va ahora
      ctx.fillStyle = '#edf2ff'; ctx.beginPath();
      ctx.moveTo(cx + dx * 5, cy + dy * 5); ctx.lineTo(cx - dx * 2 - dy * 4, cy - dy * 2 + dx * 4); ctx.lineTo(cx - dx * 2 + dy * 4, cy - dy * 2 - dx * 4); ctx.fill();
    },
  },

  saw: {   // sierra giratoria: siempre hace daño. Móvil: va y vuelve en la dirección de su rotación hasta chocar
    create: (x, y, def, rot = 0) => ({ ...box(x + 3, y + 3, 26, 26), vx: 0, vy: 0, speed: def.fixed ? 0 : 110, dir: [...DIRS[rot]], noGravity: true, gravity: 0, maxFall: 0 }),
    update(e, w, dt) {
      if (!e.speed) return;
      e.vx = e.dir[0] * e.speed; e.vy = e.dir[1] * e.speed;
      moveBody(e, w, dt);
      if (e.hitWall) e.dir[0] *= -1;
      if (e.dir[1] && (e.vy === 0 || e.y < 0 || e.y + e.h > w.level.h * T)) e.dir[1] *= -1;   // chocó arriba/abajo o salió del mundo
    },
    touch(e, p, w) {   // círculo contra caja (más justo que caja contra caja)
      const [cx, cy] = center(e);
      const dx = cx - Math.max(p.x, Math.min(cx, p.x + p.w)), dy = cy - Math.max(p.y, Math.min(cy, p.y + p.h));
      if (dx * dx + dy * dy < 11 * 11) w.hurt(p);
    },
    draw(ctx, e, t) {
      const [cx, cy] = center(e), n = 10, a0 = t * 12;
      ctx.fillStyle = '#ced4da'; ctx.beginPath();
      for (let i = 0; i < n * 2; i++) { const r = i % 2 ? 10 : 14, a = a0 + i * Math.PI / n; ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      ctx.fill();
      ctx.fillStyle = '#495057'; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
      if (e.speed) {   // flecha: hacia dónde se mueve
        const [dx, dy] = e.dir;
        ctx.fillStyle = '#ff6b6b'; ctx.beginPath();
        ctx.moveTo(cx + dx * 19, cy + dy * 19); ctx.lineTo(cx + dx * 14 - dy * 4, cy + dy * 14 + dx * 4); ctx.lineTo(cx + dx * 14 + dy * 4, cy + dy * 14 - dx * 4); ctx.fill();
      }
    },
  },

  drone: {   // patrulla en el aire; si te ve dentro de su cono (y sin paredes en medio) se detiene, apunta y dispara
    RANGE: 7 * T, SLOPE: 0.6,
    AIM: 0.25,          // s de aviso (ojo parpadeando) antes del primer disparo
    RELOAD: 0.6,        // s entre disparos mientras te sigue viendo
    BULLET_SPEED: 420,
    create: (x, y) => ({ ...box(x + 3, y + 8, 26, 16), home: x + 3, dir: -1, state: 'patrol', aim: 0, cd: 0, lost: 0, target: null }),
    sees(e, w, p) {
      const [ex, ey] = center(e), [px, py] = center(p), dx = px - ex, dy = py - ey, D = ENTITIES.drone;
      if (Math.sign(dx) !== e.dir || Math.abs(dx) > D.RANGE || Math.abs(dy) > Math.abs(dx) * D.SLOPE) return false;
      const steps = Math.ceil(Math.hypot(dx, dy) / 8);   // línea de visión: ¿hay un bloque sólido en medio?
      for (let i = 1; i < steps; i++) if (w.level.def(Math.floor((ex + dx * i / steps) / T), Math.floor((ey + dy * i / steps) / T)).solid) return false;
      return true;
    },
    update(e, w, dt) {
      if (e.frozen > 0) { e.frozen -= dt; return; }
      const D = ENTITIES.drone, seen = w.players.find(p => !p.dead && D.sees(e, w, p));
      e.cd -= dt;
      if (seen) { e.state = 'alert'; e.target = seen; e.lost = 0; }
      else if (e.state === 'alert' && (e.lost += dt) > 1) { e.state = 'patrol'; e.aim = 0; }
      if (e.state === 'patrol') {
        e.x += e.dir * 50 * dt;
        const ahead = Math.floor((e.dir > 0 ? e.x + e.w : e.x) / T), row = Math.floor((e.y + e.h / 2) / T);
        if (Math.abs(e.x - e.home) > 3 * T || w.level.def(ahead, row).solid) { e.dir *= -1; e.x += e.dir * 2; }
        return;
      }
      if (!seen) return;
      if ((e.aim += dt) < D.AIM || e.cd > 0) return;   // aviso antes del primer disparo
      const [ex, ey] = center(e), [px, py] = center(seen), d = Math.hypot(px - ex, py - ey);
      w.add('bullet', ex + e.dir * 14, ey, { vx: (px - ex) / d * D.BULLET_SPEED, vy: (py - ey) / d * D.BULLET_SPEED });
      e.cd = D.RELOAD;
    },
    ...ENEMY,
    draw(ctx, e, t) {
      const [cx, cy] = center(e), alert = e.state === 'alert', D = ENTITIES.drone;
      ctx.fillStyle = alert ? 'rgba(255,80,80,.18)' : 'rgba(255,230,120,.10)';   // cono de visión
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + e.dir * D.RANGE, cy - D.RANGE * D.SLOPE); ctx.lineTo(cx + e.dir * D.RANGE, cy + D.RANGE * D.SLOPE); ctx.fill();
      const by = e.y + Math.sin(t * 5 + e.home) * 2;
      ctx.fillStyle = '#343a40'; ctx.fillRect(e.x, by, e.w, e.h);
      ctx.fillStyle = '#868e96'; const sp = Math.abs(Math.sin(t * 40)) * 9;   // hélices
      ctx.fillRect(e.x + 4 - sp / 2, by - 4, 6 + sp, 2); ctx.fillRect(e.x + e.w - 10 - sp / 2, by - 4, 6 + sp, 2);
      ctx.fillStyle = alert ? (e.aim < D.AIM && Math.floor(t * 16) % 2 ? '#fff' : '#ff4d4f') : '#69db7c';   // ojo: verde vigilando, rojo atacando
      ctx.beginPath(); ctx.arc(cx + e.dir * 6, by + e.h / 2, 4, 0, Math.PI * 2); ctx.fill();
      drawFrozen(ctx, e);
    },
  },

  ghost: {   // atraviesa paredes y persigue al jugador más cercano, pero se queda quieto (tapándose la cara) si alguien lo mira
    SPEED: 55, SIGHT: 12 * T,
    WAKE: 12 * T,   // duerme donde lo pusieron hasta que alguien se acerca a esta distancia; despierto ya no se vuelve a dormir
    create: (x, y) => ({ ...box(x + 4, y + 4, 24, 24), dir: -1, shy: false, awake: false }),
    watched(e, w) {   // ¿algún jugador lo está mirando? (de frente y cerca; justo encima o debajo también cuenta)
      const [ex, ey] = center(e);
      return w.players.some(p => {
        if (p.dead) return false;
        const [px, py] = center(p), dx = ex - px;
        return Math.hypot(dx, ey - py) < ENTITIES.ghost.SIGHT && (Math.abs(dx) < 6 || Math.sign(dx) === p.facing);
      });
    },
    update(e, w, dt) {
      if (e.frozen > 0) { e.frozen -= dt; return; }
      const G = ENTITIES.ghost;
      if (!e.awake) {
        const [ex, ey] = center(e);
        e.awake = w.players.some(p => !p.dead && Math.hypot(center(p)[0] - ex, center(p)[1] - ey) < G.WAKE);
        if (!e.awake) return;
      }
      e.shy = G.watched(e, w);
      if (e.shy) return;
      const [ex, ey] = center(e);
      let best = null, bd = Infinity;
      for (const p of w.players) {
        if (p.dead) continue;
        const [px, py] = center(p), d = Math.hypot(px - ex, py - ey);
        if (d < bd) { bd = d; best = [px - ex, py - ey]; }
      }
      if (!best || bd < 1) return;
      e.x += best[0] / bd * G.SPEED * dt; e.y += best[1] / bd * G.SPEED * dt;
      if (Math.abs(best[0]) > 2) e.dir = Math.sign(best[0]);
    },
    touch(e, p, w) {   // no se puede pisar: es un fantasma. Congelado sí sirve de plataforma (y se rompe con dash/aplastar)
      if (e.frozen > 0) return ENEMY.touch(e, p, w);
      w.hurt(p);
    },
    hit: ENEMY.hit,   // el fuego lo deshace, el hielo lo congela en el aire
    draw(ctx, e, t) {
      const x = e.x, y = e.y + Math.sin(t * 3 + e.id) * 2, W = e.w, H = e.h;
      ctx.globalAlpha = e.shy ? .45 : .85;
      ctx.fillStyle = '#f1f3f5'; ctx.beginPath();
      ctx.arc(x + W / 2, y + W / 2, W / 2, Math.PI, 0);
      for (let i = 0; i <= 4; i++) ctx.lineTo(x + W - i * W / 4, y + H - (i % 2 ? 5 : 0));   // borde de abajo ondulado
      ctx.fill(); ctx.globalAlpha = 1;
      const fx = x + W / 2 + e.dir * 3;
      if (e.shy) {   // se tapa la cara con las manos
        ctx.fillStyle = '#ced4da'; ctx.fillRect(fx - 10, y + 7, 9, 7); ctx.fillRect(fx + 1, y + 7, 9, 7);
      } else {
        ctx.fillStyle = '#212529'; ctx.fillRect(fx - 7, y + 8, 4, 6); ctx.fillRect(fx + 3, y + 8, 4, 6);
        ctx.beginPath(); ctx.arc(fx, y + 17, 2.5, 0, Math.PI * 2); ctx.fill();
      }
      drawFrozen(ctx, e);
    },
  },

  mole: {   // escondido bajo tierra (inofensivo). Cuando te acercas, la tierra tiembla, salta fuera del agujero,
            // te lanza un pico en arco desde lo alto del salto y vuelve a caer en su agujero. En el aire se puede pisar.
            // Aplastar a su lado mientras está escondido lo saca mareado (no hace daño y se puede pisar).
    NEAR: 5 * T, WARN: 0.45, REST: 1.4, STUN: 2.5, JUMP: 640, GRAVITY: 1600, THROW: 9 * T,
    create: (x, y) => ({ ...box(x + 3, y + 8, 26, 24), home: y + 8, vy: 0, state: 'hidden', t: 0, hidden: true, armed: false, face: -1, pp: {} }),
    set(e, state, t) { Object.assign(e, { state, t, hidden: state === 'hidden' || state === 'warn' }); },
    target(e, w, range) {   // jugador vivo más cercano dentro del alcance
      const [ex, ey] = center(e);
      let best = null, bd = range;
      for (const p of w.players) {
        if (p.dead) continue;
        const [px, py] = center(p), d = Math.hypot(px - ex, py - ey);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    },
    throwPick(e, w, p) {
      const [ex, ey] = center(e), [px] = center(p), dx = px - ex;
      w.add('pick', ex, ey - 6, { vx: Math.max(-300, Math.min(300, dx / 0.8)), vy: -360 });
      e.armed = false; e.face = Math.sign(dx) || e.face;
    },
    update(e, w, dt) {
      const M = ENTITIES.mole, [ex] = center(e), ground = e.home + e.h;
      for (const p of w.players) {   // aplastar al lado (o encima) mientras está escondido → sale mareado
        const was = e.pp[p.slot]; e.pp[p.slot] = !!p.pounding && !p.dead;
        if (e.hidden && was && !p.pounding && !p.dead && p.onGround && (p.gdir ?? 1) > 0
          && Math.abs(p.x + p.w / 2 - ex) < 2.5 * T && Math.abs(p.y + p.h - ground) < 6) {
          M.set(e, 'stunned', M.STUN); w.burst(ex, ground, '#a9744f', 10);
        }
      }
      if (e.frozen > 0) { e.frozen -= dt; return; }   // congelado en el aire: se queda flotando como plataforma
      e.t -= dt;
      if (e.state === 'hidden') {
        if (e.t > 0) return;
        const near = w.players.some(p => !p.dead && Math.abs(p.x + p.w / 2 - ex) < M.NEAR && Math.abs(p.y + p.h - ground) < 3 * T);
        if (near) M.set(e, 'warn', M.WARN);
      } else if (e.state === 'warn') {
        if (Math.random() < 0.3) w.particles.push({ x: ex + (Math.random() - .5) * 20, y: ground - 4, vx: (Math.random() - .5) * 80, vy: -120, life: .3, color: '#a9744f', size: 3 });
        if (e.t <= 0) { M.set(e, 'jump', 0); Object.assign(e, { vy: -M.JUMP, armed: true }); w.burst(ex, ground, '#a9744f', 8); }
      } else if (e.state === 'jump') {
        const before = e.vy;
        e.vy += M.GRAVITY * dt; e.y += e.vy * dt;
        if (e.armed && before < 0 && e.vy >= 0) { const p = M.target(e, w, M.THROW); if (p) M.throwPick(e, w, p); else e.armed = false; }
        if (e.vy > 0 && e.y >= e.home) { Object.assign(e, { y: e.home, vy: 0 }); M.set(e, 'hidden', M.REST); w.burst(ex, ground, '#a9744f', 5); }
      } else if (e.t <= 0) M.set(e, 'hidden', M.REST);   // 'stunned': vuelve a esconderse
    },
    touch(e, p, w) {
      if (e.hidden) return;
      if (e.state === 'stunned' && !(e.frozen > 0)) {   // mareado: no hace daño, pero se puede pisar o romper
        const g = p.gdir ?? 1, stomp = p.vy * g > 0 && (g > 0 ? p.prevBottom <= e.y + 10 : p.prevTop >= e.y + e.h - 10);
        if (!(stomp || p.dashing || p.pounding)) return;
      }
      ENEMY.touch(e, p, w);
    },
    hit: ENEMY.hit,
    draw(ctx, e, t) {
      const M = ENTITIES.mole, ground = e.home + e.h, cx = e.x + e.w / 2;
      const out = e.state === 'jump' ? 1 : e.state === 'stunned' ? Math.min(1, (M.STUN - e.t) * 8) : 0;
      if (out > 0) {
        const top = e.state === 'jump' ? e.y : ground - e.h * out, f = e.face ?? -1;
        ctx.save(); ctx.beginPath(); ctx.rect(e.x - 14, top - 24, e.w + 28, ground - top + 24); ctx.clip();
        if (e.armed) {   // el pico en alto, listo para lanzarlo
          ctx.save(); ctx.translate(cx - f * 9, top + 6); ctx.rotate(-f * 0.5); drawPick(ctx); ctx.restore();
        }
        ctx.fillStyle = '#8d5b3a'; ctx.beginPath(); ctx.ellipse(cx, top + 14, 12, 14, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#6b4226'; ctx.fillRect(cx - 15, top + 14, 6, 4); ctx.fillRect(cx + 9, top + 14, 6, 4);   // bracitos
        ctx.fillStyle = '#ffa8a8'; ctx.beginPath(); ctx.arc(cx + f * 2, top + 13, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#212529';
        if (e.state === 'stunned') { ctx.font = 'bold 8px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('x  x', cx, top + 7); }
        else { ctx.fillRect(cx - 6, top + 5, 3, 3); ctx.fillRect(cx + 3, top + 5, 3, 3); ctx.fillRect(cx - 7, top + 3, 4, 1); ctx.fillRect(cx + 3, top + 3, 4, 1); }   // cejas de enfado
        ctx.fillStyle = '#fff'; ctx.fillRect(cx - 3, top + 17, 6, 4);   // dientes
        ctx.restore();
        if (e.state === 'stunned') for (let i = 0; i < 3; i++) {   // estrellitas de mareo
          const a = t * 5 + i * 2.1;
          ctx.fillStyle = '#ffd43b'; ctx.fillRect(cx + Math.cos(a) * 12 - 2, top - 4 + Math.sin(a) * 3 - 2, 4, 4);
        }
      }
      const j = e.state === 'warn' ? (Math.random() - .5) * 3 : 0;   // montículo de tierra (el agujero)
      ctx.fillStyle = '#6b4226'; ctx.beginPath(); ctx.ellipse(cx + j, ground, 15, 6, 0, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#8d5b3a'; ctx.fillRect(cx - 7 + j, ground - 5, 3, 2); ctx.fillRect(cx + 4 + j, ground - 4, 3, 2);
      drawFrozen(ctx, e);
    },
  },

  pick: {   // pico que lanza el topo: vuela en arco girando, hace daño al tocarlo y se rompe contra el suelo o una pared
    create: (x, y, o) => ({ ...box(x - 8, y - 8, 16, 16), vx: o.vx, vy: o.vy, life: 3, spin: 0 }),
    update(e, w, dt) {
      e.vy += 1400 * dt; e.x += e.vx * dt; e.y += e.vy * dt; e.spin += dt * 14 * Math.sign(e.vx || 1);
      const [cx, cy] = center(e);
      if ((e.life -= dt) <= 0 || w.level.def(Math.floor(cx / T), Math.floor(cy / T)).solid || cy > w.level.h * T + 64) {
        e.dead = true; w.burst(cx, cy, '#adb5bd', 5);
      }
    },
    touch(e, p, w) { e.dead = true; w.hurt(p); },
    draw(ctx, e) {
      const [cx, cy] = center(e);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(e.spin); drawPick(ctx); ctx.restore();
    },
  },

  cannon: {   // el bloque del cañón queda en el nivel (sólido); esto sólo dispara. Rotación: 0 arriba, 1 derecha, 2 abajo, 3 izquierda
    RELOAD: 2.4, RANGE: 16 * T, SPEED: 150,
    AIMS: [[0, -1], [1, 0], [0, 1], [-1, 0]],
    create: (x, y, def, rot = 0) => ({ ...box(x, y, T, T), rot, cd: 1, flash: 0 }),
    update(e, w, dt) {
      const C = ENTITIES.cannon, [cx, cy] = center(e);
      e.flash -= dt;
      if ((e.cd -= dt) > 0) return;
      if (!w.players.some(p => !p.dead && Math.abs(p.x - cx) < C.RANGE && Math.abs(p.y - cy) < C.RANGE)) return;   // nadie cerca: espera
      const [dx, dy] = C.AIMS[e.rot];
      w.add('cannonball', cx + dx * (T / 2 + 10), cy + dy * (T / 2 + 10), { vx: dx * C.SPEED, vy: dy * C.SPEED });
      e.cd = C.RELOAD; e.flash = 0.12;
      w.burst(cx + dx * (T / 2 + 4), cy + dy * (T / 2 + 4), '#adb5bd', 5);
    },
    draw(ctx, e) {
      if (!(e.flash > 0)) return;
      const [dx, dy] = ENTITIES.cannon.AIMS[e.rot], [cx, cy] = center(e);
      ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(cx + dx * (T / 2 + 3), cy + dy * (T / 2 + 3), 7, 0, Math.PI * 2); ctx.fill();
    },
  },

  cannonball: {   // bala lenta en línea recta: hace daño de lado, se puede pisar para rebotar; congelada flota como plataforma
    create: (x, y, o) => ({ ...box(x - 10, y - 10, 20, 20), vx: o.vx, vy: o.vy, life: 10 }),
    update(e, w, dt) {
      if (e.frozen > 0) { e.frozen -= dt; return; }
      e.x += e.vx * dt; e.y += e.vy * dt;
      const [cx, cy] = center(e);
      if ((e.life -= dt) <= 0 || w.level.def(Math.floor(cx / T), Math.floor(cy / T)).solid || cy > w.level.h * T + 64 || cy < -T * 4) {
        e.dead = true; w.burst(cx, cy, '#868e96', 6);
      }
    },
    ...ENEMY,
    draw(ctx, e) {
      const [cx, cy] = center(e);
      ctx.fillStyle = '#212529'; ctx.beginPath(); ctx.arc(cx, cy, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#868e96'; ctx.beginPath(); ctx.arc(cx - 3, cy - 3, 3, 0, Math.PI * 2); ctx.fill();
      const ex = cx + Math.sign(e.vx) * 2;   // ojitos: es pisable, como un enemigo
      ctx.fillStyle = '#fff'; ctx.fillRect(ex - 5, cy - 2, 4, 4); ctx.fillRect(ex + 1, cy - 2, 4, 4);
      drawFrozen(ctx, e);
    },
  },

  bullet: {
    create: (x, y, o) => ({ ...box(x - 4, y - 4, 8, 8), vx: o.vx, vy: o.vy, life: 3 }),
    update(e, w, dt) {
      e.x += e.vx * dt; e.y += e.vy * dt;
      const [cx, cy] = center(e);
      if ((e.life -= dt) <= 0 || w.level.def(Math.floor(cx / T), Math.floor(cy / T)).solid) { e.dead = true; w.burst(cx, cy, '#ff8787', 4); }
    },
    touch(e, p, w) { e.dead = true; w.hurt(p); },
    draw(ctx, e) { ctx.fillStyle = '#ff4d4f'; ctx.beginPath(); ctx.arc(e.x + 4, e.y + 4, 4, 0, Math.PI * 2); ctx.fill(); },
  },

  portal: {   // invierte la gravedad del jugador que lo atraviesa (cada vez que entra, no mientras está dentro)
    create: (x, y) => ({ ...box(x + 6, y - T, 20, T * 2), inside: {} }),
    update(e, w) {
      for (const p of w.players) {
        const now = !p.dead && overlap(p, e);
        if (now && !e.inside[p.slot]) {
          p.gdir = -(p.gdir ?? 1); p.vy *= 0.3; p.onGround = false; p.pounding = false;
          w.burst(p.x + p.w / 2, p.y + p.h / 2, '#9775fa', 12);
        }
        e.inside[p.slot] = now;
      }
    },
    draw(ctx, e, t) {
      const cx = e.x + e.w / 2, cy = e.y + e.h / 2;
      ctx.fillStyle = '#9775fa55'; ctx.beginPath(); ctx.ellipse(cx, cy, e.w / 2 + 2, e.h / 2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#b197fc'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, e.w / 2, e.h / 2 - 2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = '#e5dbff';   // flechas que suben y bajan
      for (const d of [-1, 1]) {
        const ay = cy + d * (8 + Math.sin(t * 4) * 4);
        ctx.beginPath(); ctx.moveTo(cx - 6, ay); ctx.lineTo(cx + 6, ay); ctx.lineTo(cx, ay + d * 8); ctx.fill();
      }
    },
  },

  powerup: {
    create: (x, y, def) => ({ ...box(x + 5, y + 5, 22, 22), power: def.power }),
    touch(e, p, w) {
      if (p.power === e.power) return;   // ya lo tiene: lo deja para otro jugador
      const old = POWERS[p.power], pw = POWERS[e.power];
      p.power = e.power; e.dead = true;   // un solo poder a la vez: el nuevo reemplaza al anterior y el objeto desaparece
      w.burst(e.x + 11, e.y + 11, pw.color, 14);
      w.say(`P${p.slot + 1} ${old ? `cambió ${old.icon} por` : 'obtuvo el poder:'} ${pw.label} ${pw.icon}`);
    },
    draw(ctx, e, t) {
      const pw = POWERS[e.power], bob = Math.sin(t * 3) * 3;
      ctx.save(); ctx.translate(e.x + 11, e.y + 11 + bob); ctx.rotate(Math.PI / 4);
      ctx.fillStyle = pw.color; ctx.fillRect(-10, -10, 20, 20); ctx.restore();
      ctx.font = '14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(pw.icon, e.x + 11, e.y + 12 + bob);
    },
  },

  fireball: {   // rebota por el suelo, quema enemigos
    create: (x, y, o) => ({ ...box(x - 6, y - 6, 12, 12), vx: 0, vy: 150, dir: o.dir, owner: o.owner, life: 2, gravity: 1800, maxFall: 700 }),
    update(e, w, dt) {
      e.vx = e.dir * 430; moveBody(e, w, dt);
      if (e.onGround) e.vy = -260;   // rebote bajo: así no pasa por encima de los enemigos
      if (e.hitWall || (e.life -= dt) <= 0 || e.y > w.level.h * T) { e.dead = true; w.burst(e.x + 6, e.y + 6, '#ff6b35', 5); }
      hitEnemies(e, w, 'fire');
    },
    draw(ctx, e, t) {
      ctx.fillStyle = '#ff6b35'; ctx.beginPath(); ctx.arc(e.x + 6, e.y + 6, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd43b'; ctx.beginPath(); ctx.arc(e.x + 6, e.y + 6, 3 + Math.sin(t * 30), 0, Math.PI * 2); ctx.fill();
    },
  },

  iceball: {   // va en línea recta y congela: el enemigo congelado sirve de plataforma
    create: (x, y, o) => ({ ...box(x - 7, y - 5, 14, 10), vx: 0, vy: 0, dir: o.dir, owner: o.owner, life: 0.7, noGravity: true, gravity: 0, maxFall: 0 }),
    update(e, w, dt) {
      e.vx = e.dir * 480; moveBody(e, w, dt);
      const cx = e.x + 7, cy = e.y + 5;   // congela el ácido por el que pasa o que tiene justo debajo (puente)
      for (const y of [cy, cy + T / 2]) w.freezeAcid(Math.floor(cx / T), Math.floor(y / T));
      if (e.hitWall || (e.life -= dt) <= 0) { e.dead = true; w.burst(e.x + 7, e.y + 5, '#a5d8ff', 5); }
      hitEnemies(e, w, 'ice');
    },
    draw(ctx, e) {
      ctx.fillStyle = '#d0ebff'; ctx.beginPath();
      ctx.moveTo(e.x, e.y + 5); ctx.lineTo(e.x + 7, e.y); ctx.lineTo(e.x + 14, e.y + 5); ctx.lineTo(e.x + 7, e.y + 10); ctx.fill();
    },
  },
};
