import { advanceMotion, heights } from './motion.js';
import { drawAndroid } from './android.js';
import { CHARACTERS, GRAVITY } from '../game/player.js';
import { h, btn, toast } from '../core/dom.js';
import { anyPressed, handleLocalJoin, DEVICE_NAMES } from '../scenes/joining.js';
import { initial, stages, crew, readProgress, saveKey, createMission, checkpoint, encounter, revisit, remember } from './story.js';
import { controls } from './keys.js';
import { canCast, kits, recipe } from './techniques.js';
import { HarborAudio } from './audio.js';
import { prepareArt } from './backdrop.js';
import { study } from './training.js';
import { drawEnemy } from './machines.js';
import { drawField, drawTurret, drawMark } from './technique-art.js';
import { drawEffects, drawFighterAura } from './effects.js';
import { drawMission } from './view.js';
import { duelMenu, practice } from './duels.js';
import { arenas } from './boss-patterns.js';
import { openChart } from './chart.js';
import { objective } from './explore.js';
import { endOf } from './districts.js';

const label = text => h('small', {}, text);
const primary = (text, fn) => btn([text, h('span', {}, '→')], fn, { className: 'primary' });

export function CampaignScene({duels=false,training=false,patrols=false}={}) {
  let app, world, scenery, closed = false, mode, progress = readProgress();
  const players = [];
  const audio=new HarborAudio();
  let transition=0, reply, restoreTouch, specialButton, chart, visit;
  let challenge, drawRivals, matchTime=0, expert=false;
  const gesture=() => audio.unlock();
  const visibility=() => {
    if (document.hidden && mode==='play') pause();
    if (document.hidden) audio.ctx?.suspend().catch(()=>{});
    else if (world) audio.unlock();
  };
  const studies = crew.map((_, i) => ({ motion: {}, char: CHARACTERS[i], offset: 0 }));
  let preview = 'Bocetos', elapsed = 0;

  function updateStudies(dt) {
    elapsed += dt;
    studies.forEach((s,i) => {
      const t = elapsed % 1.55;
      const jump = preview === 'Salto' ? Math.max(0,t-.25) : 0;
      s.offset = Math.max(0, jump*s.char.jump-GRAVITY*jump*jump/2);
      s.onGround = !s.offset;
      s.vy = s.onGround ? 0 : GRAVITY*jump-s.char.jump;
      s.vx = preview === 'Carrera' ? s.char.speed : 0;
      s.facing=1;
      if (preview==='Combate') {
        if (!s.demo || !dt || s.demo.w.fxTime>=(i===2 ? 6.5 : 4.3)) s.demo=study(i);
        if (dt) s.demo.update(dt);
      }
      advanceMotion(s.motion,s,i,dt);
    });
  }

  function drawStudies() {
    studies.forEach(({ canvas, motion, offset }, i) => {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0,0,canvas.width,canvas.height);
      const zoom = preview === 'Salto' ? 4.7 : 5.9;
      if (preview==='Combate') {
        const {p,w,startX,startY}=studies[i].demo;
        ctx.save(); ctx.translate(109,302); ctx.scale(2.34,2.34);
        ctx.translate(-startX,-startY);
        ctx.lineJoin=ctx.lineCap='round';
        if (p.field) drawField(ctx,p.field);
        drawEnemy(ctx,w.training,w.fxTime);
        drawMark(ctx,w.training,w.fxTime);
        drawAndroid(ctx,p.x+p.w/2,p.y+p.h,heights[i],i,p.motion,w.fxTime,p);
        if (p.turret) drawTurret(ctx,p.turret);
        drawFighterAura(ctx,p,w.fxTime);
        drawEffects(ctx,w);
        ctx.restore();
      } else drawAndroid(ctx,200,345-offset*.56,heights[i]*zoom,i,motion,elapsed);
    });
  }
  // El navegador ya procesa Enter sobre un botón con foco.
  const nativeEnter = e => {
    if (e.code === 'Enter' && e.target.tagName === 'BUTTON') e.stopPropagation();
  };
  const home = () => app.go('menu');
  const title = () => stages[progress.step].time ? 'Prólogo  /  Puerto Áureo' : 'Capítulo 01  /  Recuperación';
  const lead = () => crew[players[0].char].name;
  const persist = () => {
    if (challenge) return;
    try { localStorage.setItem(saveKey, JSON.stringify(progress)); }
    catch { toast('No se pudo guardar. El avance solo durará esta sesión.'); }
  };

  function choose(i) {
    if (!players.length) players.push({device:app.input.isTouch ? 'touch' : 'kbL',char:i});
    else players[0].char=i;
    if (world?.training) start();
    else if (mode==='duels') showDuels();
    else briefing();
  }

  function switchRivals() {
    patrols=!patrols;
    showDuels();
  }

  function showDuels() {
    world=null;
    challenge=null;
    mode='duels';
    audio.pause(true);
    app.input.showTouch(false);
    drawRivals=duelMenu(app,players,{
      onFight:step=>{ challenge=step; start(); },onBack:duels ? home : briefing,choose,expert,
      patrols,switchRivals,setExpert:value=>{ expert=value; showDuels(); },
    });
  }

  function briefing() {
    mode = 'briefing';
    const saved = progress.step !== 'bridge' || !!progress.fallen;
    app.ui(h('main', { className: 'sf briefing' },
      h('div', { className: 'dossier' },
        label('Still Five    /    Unidad de rescate    ·    1–4 locales'),
        h('h2', {}, saved ? title() : 'Puerto Áureo'),
        h('p', {}, saved ? objective(progress,endOf(progress.entry)?.room) ?? 'Transmisión recuperada. Fin de la demo.'
          : 'La Peregrina regresa en llamas. La misma nave espera para despegar.'),
        h('div', { className: 'studies', role: 'group', 'aria-label': 'Vista de personajes' },
          ['Bocetos','Reposo','Carrera','Salto','Combate'].map(name => btn(name, () => {
            preview = name;
            elapsed = 0;
            updateStudies(0);
            briefing();
          }, { 'aria-pressed': preview === name }))),
        h('div', { className: 'roster' }, crew.map((c, i) => {
          const members = players.flatMap((p,j) => p.char === i ? ['P' + (j+1)] : []);
          const study = preview !== 'Bocetos';
          if (study) studies[i].canvas = h('canvas', { width: 400, height: 380 });
          return btn([study ? h('div', { className: 'portrait study'+(preview==='Combate' ? ' action' : '') }, studies[i].canvas)
            : h('div', { className: 'portrait', style: 'background-position:' + c.portrait }),
            h('strong', {}, c.name), h('span', {}, preview==='Combate' ? kits[i].name : c.skill), h('b', {}, members.join(' '))],
            () => choose(i), { 'aria-pressed': !!members.length, style: '--accent:' + c.color });
        })),
        h('p', { className: 'controls' }, players.map((p,i) => 'P' + (i+1) + ' · ' + DEVICE_NAMES[p.device]).join('    /    ') || 'Elige un operativo para empezar.'),
        h('p', { className: 'controls' }, app.input.isTouch ? 'Toca un retrato para cambiar de operativo.' :
          'Espacio o ↑ para unirse  ·  A/D o ←/→ para elegir  ·  Shift para salir'),
        h('div', { className: 'actions' }, btn('← Menú', home),btn('Duelos',showDuels),
          btn('Práctica',train),
          saved && btn('Nueva campaña', () => {
            if (confirm('¿Reemplazar el avance de Still Five y comenzar desde el prólogo?')) {
              progress = initial; persist(); briefing();
            }
          }),
          primary(progress.step === 'end' ? 'Final y exploración' : saved ? 'Continuar' : 'Iniciar misión', start)))));
  }

  function train() {
    if (!players.length) {
      const device=app.input.devices().find(d=>app.input.ctrl(d).pressed.special);
      if (device) players.push({device,char:0});
    }
    challenge='training';
    start();
  }

  function start() {
    if (!players.length) players.push({device:app.input.isTouch ? 'touch' : 'kbL',char:0});
    drawRivals=null;
    matchTime=0;
    const save=visit==null ? progress : revisit(progress,visit);
    world=challenge ? practice(challenge,players,expert) : createMission(save,players);
    world.onSound=(...event) => audio.play(...event);
    audio.unlock();
    audio.pause(false);
    if (challenge) return play();
    if (progress.step==='end' && visit==null) return interact();
    play();
    if (progress.step==='clock') {
      world.message={from:'Red de rescate',text:'Cuatro cuerpos. Cinco identidades.',until:4.4};
    }
  }

  function explore(year) {
    visit=year;
    start();
    world.message={from:'Puerto Áureo',text:year ? '2619  ·  Exploración libre' : '2472  ·  Exploración libre',until:3.1};
  }

  const mapKey=()=>players.some(p=>p.device==='kbR') ? 'V' : 'M';
  function map() {
    mode='map';
    audio.pause(true);
    app.input.showTouch(false);
    app.input.touch={};
    app.input.touchEdges={};
    chart=openChart(app,world,play,()=>explore(1-visit));
  }

  function play() {
    mode='play';
    chart=null;
    audio.pause(false);
    app.input.showTouch(true);
    const pauseButton=btn('Ⅱ',pause,{title:'Pausa','aria-label':'Pausa'});
    const toggle=btn('',() => {
      audio.unlock();
      audio.set('muted',!audio.settings.muted);
      refresh();
      toggle.blur();
    });
    function refresh() {
      toggle.title=audio.settings.muted ? 'Activar sonido' : 'Silenciar';
      toggle.setAttribute('aria-label',toggle.title);
      toggle.className=audio.settings.muted ? 'sound muted' : 'sound';
    }
    refresh();
    const picker=world.training && h('div',{className:'sf training-pick',role:'group','aria-label':'Operativo de práctica'},
      crew.map((c,i)=>btn([h('i',{style:'background-position:'+c.portrait}),
        !app.input.isTouch && h('b',{},String(i+1))],()=>choose(i),{
        title:c.name+' · '+kits[i].name,'aria-label':c.name,'aria-pressed':players[0].char===i,style:'--accent:'+c.eyes})));
    app.ui(picker,h('div',{className:'sf corner mission-tools'},
      !challenge && btn(app.input.isTouch ? 'Mapa' : 'Mapa · '+mapKey(),map,
        {className:'map-toggle',title:'Mapa del puerto','aria-label':'Mapa del puerto'}),
      (world.training || world.spar) && btn('←',showDuels,{title:'Duelos','aria-label':'Duelos'}),toggle,pauseButton));
  }

  function mix() {
    return h('div',{className:'mix'},[['music','Música'],['fx','Efectos']].map(([key,name]) =>
      h('label',{},name,h('input',{type:'range',min:0,max:100,step:5,value:Math.round(audio.settings[key]*100),
        oninput:e=>{
          audio.set('muted',false);
          audio.set(key,Number(e.target.value)/100);
        }}))));
  }

  function dialog(state,heading,name,lines,options,art=false) {
    mode=state;
    app.input.showTouch(false);
    app.input.touch={};
    app.ui(h('div',{className:'sf curtain '+state},
      h('section',{className:'transmission',role:'dialog','aria-label':name},
        art && h('img',{src:'src/campaign/art/k17.webp',alt:'K-17 con una taza entre las pinzas'}),
        h('div',{className:'message'},
          label(heading),h('h2',{},name),
          lines.map(([from,text])=>h('p',{},h('b',{},from),' ',text)),
          state==='pause' && mix(),
          options.map(([text,action,cost]) => btn([text,cost && h('span',{},cost)],action))))));
  }

  function pause() {
    audio.pause(true);
    const help=players.map(({device,char},i)=>{
      const keys=controls(device);
      const {move,jump,hit,down,dash,special}=keys;
      return ['P'+(i+1)+' · '+crew[char].name+'   /   '+special+'  '+kits[char].name+'   ·   '+recipe(char,keys),
        move+' Mover   ·   '+jump+' Saltar   ·   '+hit+' Atacar   ·   '+dash+' Esquivar   ·   '+down+' Parar / Usar'];
    });
    if (players.length===1) {
      const {char,device}=players[0], keys=controls(device);
      help.push(['Combo',kits[char].tip],[kits[char].aerial,'En el aire, '+keys.down+' + '+keys.hit+'.']);
    }
    if (world.training) return dialog('pause','Banco de pruebas  /  '+lead(),'Práctica',help,[
      ['Continuar',play],['Cambiar operativo',()=>choose((players[0].char+1)%crew.length)],
      ['Reiniciar práctica',start],['Ir a duelos',showDuels],['Salir al menú',home],
    ]);
    if (players.length>1) help.push(['Reanimar','Mantén el botón de parar un segundo junto al compañero caído.']);
    if (challenge) return dialog('pause',world.spar ? 'Centinelas  /  '+world.spar.name :
      (expert ? 'Desafío' : 'Duelos')+'  /  '+arenas[world.duel.kind].name,'Pausa',
      [['Objetivo',world.spar?.hint ?? stages[challenge].task],...help],[
        ['Continuar',play],['Reintentar',start],['Elegir otro rival',showDuels],['Salir al menú',home],
      ]);
    dialog('pause',visit==null ? title() : 'Exploración libre  /  '+(visit ? '2619' : '2472'),
      'Pausa',[['Objetivo',objective(world.progress,world.room)],...help],[
      ['Continuar',play],['Mapa del puerto',map],
      ...(visit==null ? [] : [['Viajar a '+(visit ? '2472' : '2619'),()=>explore(1-visit)]]),
      ['Volver al punto de control',start],['Salir al menú',home],
    ]);
  }

  function result(won) {
    reply=.22;
    const hits=(world.spar ?? world.duel).hits;
    const stats=matchTime.toFixed(1).replace('.',',')+' s   ·   '+hits+(hits===1 ? ' golpe recibido' : ' golpes recibidos');
    dialog('result',world.spar?.name ?? arenas[world.duel.kind].name,
      won ? (expert && !world.spar ? 'Desafío superado' : 'Duelo superado') : 'Equipo caído',
      [[players.map(p=>crew[p.char].name).join('  /  '),stats]],[
        [won ? 'Repetir duelo' : 'Reintentar',start],['Elegir otro rival',showDuels],['Salir al menú',home],
      ]);
  }

  function advance(change,transmission) {
    progress={...world.progress,...change};
    delete progress.entry;
    if (progress.step==='clock') {
      // Fundido entre los dos momentos del puerto. El taller tiene sus
      // propios chasis, independientes de los de la bahía.
      progress.past=progress.fallen;
      delete progress.fallen;
      persist();
      mode='crossing';
      transition=3.68;
      world.launch={time:0,choice:progress.anchor};
      audio.play('launch');
      app.ui();
      return;
    }
    persist();
    if (progress.step==='end') return interact();
    checkpoint(world,progress);
    if (transmission) {
      const [from,text]=transmission;
      world.message={from,text,until:world.t+3.45};
    } else if (progress.step==='cell') {
      world.message={from:'K-17',text:'Arriba, a la izquierda.',until:world.t+2.1};
    }
    if (mode!=='play') play();
  }

  function interact() {
    const {title:name,lines,options,art}=encounter(progress,lead());
    if (!options) return dialog('end','Still Five  /  Puerto Áureo',name,lines,[
      ['Explorar 2472',()=>explore(0)],['Explorar 2619',()=>explore(1)],['Volver al menú',home],
    ]);
    if (options.length===1) return advance(options[0][1],lines[0]);
    // Exigir una pulsación nueva tras abrir una decisión con el mando.
    reply=.21;
    dialog('story',title(),name,lines,options.map(([text,change,cost])=>
      [text,()=>advance(change),cost]),art);
  }

  function initTouch() {
    const names={power:['✦','Golpear'],special:['◆','Habilidad especial'],jump:['↑','Saltar'],dash:['»','Esquivar'],down:['◇','Parar o usar']};
    const saved=[];
    for (const el of app.input.touchEl.querySelectorAll('[data-a]')) {
      const name=names[el.dataset.a];
      if (!name) continue;
      if (el.dataset.a==='special') {
        specialButton=el;
        el.hidden=false;
        saved.push(()=>{
          el.hidden=true;
          el.style.removeProperty('--charge');
          el.style.removeProperty('--light');
          el.classList.remove('charging');
        });
      }
      const [prev,aria]=[el.textContent,el.getAttribute('aria-label')];
      saved.push(()=>{
        el.textContent=prev;
        if (aria) el.setAttribute('aria-label',aria); else el.removeAttribute('aria-label');
      });
      el.textContent=name[0];
      el.setAttribute('aria-label',name[1]);
    }
    return () => saved.forEach(fn=>fn());
  }

  function showCharge() {
    const p=world.players.find(q=>q.device==='touch');
    if (!specialButton || !p) return;
    const {cd,color}=kits[p.index], ready=canCast(p);
    const amount=ready ? 100 : p.specialCd ? Math.floor(100*(1-p.specialCd/cd)) : 0;
    const style=specialButton.style;
    if (style.getPropertyValue('--light')!==color) style.setProperty('--light',color);
    if (style.getPropertyValue('--charge')!==amount+'%') {
      style.setProperty('--charge',amount+'%');
      specialButton.classList.toggle('charging',!ready);
    }
  }

  return {
    enter(a) {
      app=a;
      app.input.campaign=true;
      prepareArt();
      restoreTouch=initTouch();
      addEventListener('keydown',nativeEnter,true);
      addEventListener('pointerdown',gesture);
      addEventListener('keydown',gesture);
      document.addEventListener('visibilitychange',visibility);
      if (training) train();
      else if (duels) showDuels();
      else briefing();
      // Los dos duelos quedan al otro lado del puerto, fuera del astillero.
      if (!duels) import('./scenery.js').then(({createScenery})=>{
        if (!closed) scenery=createScenery();
      }).catch(err=>console.warn('Escenario 2D activo',err));
    },
    exit() {
      removeEventListener('keydown',nativeEnter,true);
      removeEventListener('pointerdown',gesture);
      removeEventListener('keydown',gesture);
      document.removeEventListener('visibilitychange',visibility);
      closed=true;
      app.input.campaign=false;
      app.input.touch={};
      app.input.touchEdges={};
      restoreTouch();
      audio.dispose();
      scenery?.dispose();
    },
    update(dt) {
      const input=app.input;
      const mapPressed=()=>input.keyPressed('KeyV') || mapKey()==='M' && input.keyPressed('KeyM');
      if (mode==='duels') {
        elapsed+=dt;
        if (input.keyPressed('Escape')) return duels ? home() : briefing();
        if (anyPressed(input,'special')) return train();
        if (input.keyPressed('KeyC')) return switchRivals();
        if (!patrols && anyPressed(input,'power')) { expert=!expert; return showDuels(); }
        if (!players.length) {
          const device=input.devices().find(d=>input.ctrl(d).pressed.left || input.ctrl(d).pressed.right);
          if (device) players.push({device,char:0});
        }
        if (handleLocalJoin(input,players)) showDuels();
        const buttons=[...document.querySelectorAll('.duel-card')];
        const current=buttons.indexOf(document.activeElement);
        if (anyPressed(input,'down')) buttons[(Math.max(0,current)+1)%buttons.length].focus();
        if (anyPressed(input,'start')) buttons[Math.max(0,current)].click();
      } else if (mode==='briefing') {
        if (preview!=='Bocetos') updateStudies(dt);
        if (input.keyPressed('Escape')) return home();
        if (anyPressed(input,'special')) return train();
        if (anyPressed(input,'start')) return start();
        if (handleLocalJoin(input,players)) briefing();
      } else if (mode==='crossing') {
        transition-=dt;
        world.launch.time+=dt;
        world.fxTime+=dt;
        if (transition<=1.03) start();
      } else if (mode==='map') {
        if (mapPressed() || input.keyPressed('Escape') || anyPressed(input,'start')) return play();
        if (anyPressed(input,'left')) chart.change(-1);
        if (anyPressed(input,'right') || anyPressed(input,'down')) chart.change(1);
      } else if (mode==='play') {
        transition=Math.max(0,transition-dt);
        if (input.keyPressed('Escape') || anyPressed(input,'start')) return pause();
        if (!challenge && mapPressed()) return map();
        if (world.spar && input.keyPressed('KeyR')) return start();
        if (world.training) {
          for (let i=0;i<crew.length;i++) if (input.keyPressed('Digit'+(i+1))) return choose(i);
          if (input.keyPressed('KeyR')) return start();
          // La práctica directa puede abrirse sin pasar por el selector.
          // Un solo jugador puede alternar entre teclado, mando y pantalla.
          if (players.length===1) {
            const device=input.devices().find(d=>Object.values(input.ctrl(d).pressed).some(Boolean));
            if (device) players[0].device=world.players[0].device=device;
          }
        }
        audio.update(world);
        world.update(dt,input);
        if (world.training) return;
        if (challenge) {
          const opponent=world.spar?.enemy ?? world.duel;
          if ((world.spar || opponent.engaged) && opponent.state!=='down') matchTime+=dt;
          if (world.resetPending) {
            mode='fallen';
            app.input.showTouch(false);
            app.input.touch={};
            app.ui();
            for (const p of world.players) p.respawnT=1.14;
          } else if (world.spar ? !opponent.hp && opponent.elapsed>=.92 : world.request) result(true);
        } else {
          if (world.dirty) {
            progress=visit==null ? world.progress : remember(progress,world.progress);
            persist();
            world.dirty=false;
          }
          if (world.request) interact();
        }
      } else if (mode==='fallen') {
        world.update(dt,input);
        if (world.players[0].respawnT<.3) result(false);
      } else {
        if (mode!=='pause') { world.fxTime+=dt; audio.update(world); }
        if (input.keyPressed('Escape')) return mode==='pause' ? play() : challenge ? showDuels() : home();
        if (reply>0) { reply-=dt; return; }
        const buttons=[...document.querySelectorAll('.transmission button')];
        const index=buttons.indexOf(document.activeElement);
        const previous=anyPressed(input,'left');
        if (previous || anyPressed(input,'right') || anyPressed(input,'down')) {
          buttons[index<0 ? 0 : (index+(previous ? -1 : 1)+buttons.length)%buttons.length].focus();
        } else if (anyPressed(input,'start') || anyPressed(input,'jump')) {
          if (index<0 && buttons.length>1) buttons[0].focus();
          else buttons[Math.max(0,index)].click();
        }
      }
    },
    render(ctx,view) {
      if (mode==='map') chart.draw();
      if (mode==='play' && app.input.isTouch) showCharge();
      if (mode==='briefing' && preview!=='Bocetos') drawStudies();
      if (mode==='duels') drawRivals(elapsed);
      if (world) drawMission(ctx,view,world,scenery,mode==='play');
      if (transition>0) {
        ctx.save();
        const fade=Math.max(0,Math.min(1,(1.86-transition)*2.1,transition*1.45));
        ctx.globalAlpha=fade;
        ctx.fillStyle='#06161f'; ctx.fillRect(0,0,view.w,view.h);
        ctx.fillStyle='#fff2d9'; ctx.textAlign='center';
        ctx.font='600 21px system-ui';
        ctx.fillText('Cinco minutos después',view.w/2,view.h/2);
        ctx.restore();
      }
    },
  };
}
