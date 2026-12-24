// Instrumentos de síntesis del puerto. No hay descargas, bancos de muestras
// ni un temporizador externo al juego. El reloj de Web Audio marca el compás.
const soundKey='still-five.audio.v1';
const notes=[293.66,349.23,329.63,440,392];
const pitch=[146.83,116.54,130.81,110];
const clamp=(v,a,b) => Math.max(a,Math.min(b,v));
const quiet=.0001;
function levels() {
  try {
    const saved=JSON.parse(localStorage.getItem(soundKey));
    if (saved) return { muted:!!saved.muted,music:clamp(Number(saved.music) || 0,0,1),fx:clamp(Number(saved.fx) || 0,0,1) };
  } catch { /* Las preferencias son opcionales. */ }
  return { muted:false,music:.6,fx:.82 };
}

function audioBuffer(ctx,seconds,channels=1,decay=0) {
  const length=Math.ceil(ctx.sampleRate*seconds);
  const data=ctx.createBuffer(channels,length,ctx.sampleRate);
  for (let ch=0;ch<channels;ch++) {
    const a=data.getChannelData(ch);
    for (let i=0;i<length;i++) a[i]=(Math.random()*2-1)*Math.pow(1-i/length,decay);
  }
  return data;
}
function gain(ctx,to,amount) {
  const g=ctx.createGain();
  g.gain.value=amount;
  g.connect(to);
  return g;
}

export class HarborAudio {
  constructor() {
    this.settings=levels();
    this.closed=false;
    this.paused=false;
    this.beat=0;
    this.cooldowns=new Map();
  }
  // Llamado desde el primer gesto del usuario. El juego también funciona
  // en navegadores sin Web Audio o con reproducción bloqueada.
  unlock(context) {
    if (this.closed || this.failed) return;
    try {
      if (!this.ctx) this.build(context || new AudioContext());
      if (this.ctx.state==='suspended') this.ctx.resume().catch(()=>{});
    } catch {
      this.failed=true;
    }
  }
  build(ctx) {
    this.ctx=ctx;
    this.noise=audioBuffer(ctx,2.7);
    const limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-12; limiter.knee.value=14; limiter.ratio.value=5;
    limiter.attack.value=.004; limiter.release.value=.21;
    limiter.connect(ctx.destination);
    this.master=gain(ctx,limiter,0);
    this.fx=gain(ctx,this.master,this.settings.fx);
    this.music=gain(ctx,this.master,this.settings.music);
    const echo=ctx.createConvolver();
    echo.buffer=audioBuffer(ctx,1.98,2,3);
    this.fx.connect(gain(ctx,echo,.16));
    this.music.connect(gain(ctx,echo,.34));
    echo.connect(this.master);
    this.wind=ctx.createBiquadFilter();
    this.wind.type='lowpass'; this.wind.frequency.value=510; this.wind.Q.value=.6;
    this.wind.connect(this.fx);
    this.wash=gain(ctx,this.wind,.069);
    const air=ctx.createBufferSource();
    air.buffer=this.noise; air.loop=true;
    air.connect(this.wash);
    air.start();
    this.next=ctx.currentTime;
    this.sync();
  }
  sync() {
    const ctx=this.ctx;
    if (!ctx || this.closed) return;
    const now=ctx.currentTime;
    const {muted,fx,music}=this.settings;
    this.master.gain.setTargetAtTime(muted ? 0 : this.paused ? .055 : .96,now,.034);
    this.fx.gain.setTargetAtTime(fx,now,.03);
    this.music.gain.setTargetAtTime(music,now,.05);
  }
  set(key,value) {
    this.settings[key]=value;
    try { localStorage.setItem(soundKey,JSON.stringify(this.settings)); } catch { /* sesión privada */ }
    this.sync();
  }
  pause(on) { this.paused=on; this.sync(); }
  dispose() {
    this.closed=true;
    if (this.ctx && this.ctx.state!=='closed') this.ctx.close?.().catch(()=>{});
  }

  voice(bus,start,freq,to,len,vol,type='sine',attack=.004) {
    const ctx=this.ctx;
    const oscillator=ctx.createOscillator();
    oscillator.type=type;
    oscillator.frequency.setValueAtTime(freq,start);
    if (to!==freq) oscillator.frequency.exponentialRampToValueAtTime(to,start+len*.82);
    this.envelope(oscillator,bus,start,len,vol,attack);
    oscillator.start(start);
    oscillator.stop(start+len+.015);
  }
  envelope(source,bus,start,len,vol,attack) {
    const amp=gain(this.ctx,bus,quiet);
    amp.gain.setValueAtTime(quiet,start);
    amp.gain.linearRampToValueAtTime(vol,start+Math.min(len*.65,attack));
    amp.gain.exponentialRampToValueAtTime(quiet,start+len);
    source.connect(amp);
  }
  air(bus,start,hz,to,len,vol,q=.8) {
    const ctx=this.ctx;
    const source=ctx.createBufferSource();
    source.buffer=this.noise;
    const filter=ctx.createBiquadFilter();
    filter.type='bandpass'; filter.Q.value=q;
    filter.frequency.setValueAtTime(hz,start);
    filter.frequency.exponentialRampToValueAtTime(to,start+len);
    source.connect(filter);
    this.envelope(filter,bus,start,len,vol,.012);
    source.start(start,Math.random()*.83,len);
  }

  update(w) {
    const ctx=this.ctx;
    if (!ctx || this.closed || this.paused || this.failed || this.settings.muted) return;
    const now=ctx.currentTime;
    this.cam=w.camera;
    const duel=w.duel?.engaged && w.duel.state!=='down' ? w.duel : null;
    const boss=duel?.kind==='boss';
    const pulling=duel?.kind==='witness';
    const combat=w.enemies.some(e => e.hp && w.active(e) && !['idle','down'].includes(e.state));
    const flooded=w.room==='pumps', quietHall=w.room==='archive' || w.room==='lookout';
    const wind=flooded ? .108 : quietHall ? .025 : w.room ? .045 : w.zone ? .039 : .082;
    this.wind.frequency.setTargetAtTime(flooded ? 217 : w.zone ? 410 : 650+Math.sin(now*.43)*220,now,.42);
    this.wash.gain.setTargetAtTime((wind+Math.sin(now*1.15)*.019)*(pulling ? .27 : 1),now,.2);
    if (this.next<now) this.next=now+.018;
    while (this.next<now+.12) {
      const at=this.next;
      const n=this.beat++%64, step=n%16;
      const root=pitch[Math.floor(n/16)];
      const tempo=boss ? 99+duel.phase*8 : pulling ? 78+duel.phase*6 : quietHall ? 57 : w.room==='rail' ? 86 : 76;
      const beat=60/tempo/2;
      this.next+=beat;
      if (this.hush>at) continue;
      const bus=this.music;
      if (w.room) {
        if (flooded && step%4===2) this.air(this.fx,at,530,88,1.15,.092);
        if (w.room==='rail' && w.platforms[0]?.wait<=0) {
          this.air(this.fx,at,750,186,.24,.075);
          this.voice(this.fx,at+.12,148,79,.23,.041,'triangle');
        }
        if (quietHall && step%4===0) {
          const f=notes[(n/4)%5]*1.5;
          this.voice(bus,at,f,f*.996,2.1,.05,'sine',.32);
          this.voice(bus,at+beat,f*2,f*2.004,1.67,.021,'sine',.13);
        }
        if (w.room==='garden' && step%8===5) {
          this.voice(this.fx,at,1760,2060,.173,.02);
          this.voice(this.fx,at+.14,2050,1320,.25,.018);
        }
      }
      if (pulling) {
        if (!(n%4)) {
          this.voice(bus,at,root,root*.75,2.7,.119,'sine',.29);
          this.voice(bus,at,root*.5,root*.49,1.6,.119,'triangle',.15);
        }
        if (step===3 || step===10 || step===13) {
          const high=notes[(step+Math.floor(n/16))%5];
          this.voice(bus,at,high*1.49,high*1.5,1.23,.061,'sine',.18);
        }
        if (duel.phase===2 && n%2===0) {
          this.voice(bus,at,103,39,.55,.165);
          this.air(bus,at,390,125,.27,.12);
        }
        continue;
      }
      if (step===0 || step===8) {
        this.voice(bus,at,root/2,root/2,4.4,.158,'sine',.34);
        this.voice(bus,at,root*1.501,root*1.496,4,.045,'triangle',.85);
        this.voice(bus,at,root*2,root*2,3.3,.03,'sine',.68);
      }
      if (step<8) {
        const i=[0,2,3,4,6].indexOf(step);
        if (i>=0) {
          const f=notes[i]*(w.zone ? .5 : 1)*(n>=32 && i===4 ? .75 : 1);
          this.voice(bus,at,f,f,1.67,.102,'sine',.014);
          this.voice(bus,at,f*2.009,f*2,.53,.032);
          this.voice(bus,at,f*3.02,f*3,.25,.015);
        }
      }
      if ((combat || boss) && n%(boss ? 2 : 4)===0) {
        this.voice(bus,at,108,38,.46,.18,'sine',.01);
        this.air(bus,at,630,110,.18,.18);
        if (boss) this.voice(bus,at+beat*.7,root,root*.993,.39,.059,'triangle');
      }
      if (boss && duel.phase>1 && n%2) {
        this.air(bus,at,2700,970,.16,.09);
        if (duel.phase===3) {
          this.voice(bus,at,root*.749,root*.746,.31,.114,'triangle');
          if (n%4===3) this.voice(bus,at+beat*.52,90,56,.21,.13);
        }
      }
      if (w.zone && n%8===5) {
        this.voice(this.fx,at,881,1160,.18,.019);
        this.voice(this.fx,at+.08,1220,1450,.32,.011);
      }
      if (!w.zone && n===26) {
        this.voice(this.fx,at,109.7,110,3.3,.042,'triangle',.76);
        this.voice(this.fx,at,146,146.8,3.1,.039,'sine',.8);
      }
    }
  }

  play(id,x,variant=0) {
    const ctx=this.ctx;
    if (!ctx || this.failed || this.paused || this.closed || this.settings.muted || !this.settings.fx) return;
    const now=ctx.currentTime;
    if (now<(this.cooldowns.get(id) || 0)) return;
    const cam=this.cam;
    const offset=cam && Number.isFinite(x) ? (x-cam.x)*cam.zoom/(cam.vw*.5) : 0;
    const level=clamp(1.7-Math.abs(offset),0,1);
    if (!level) return;
    this.cooldowns.set(id,now+(id==='step' ? .073 : .024));
    const bus=ctx.createStereoPanner?.() ?? ctx.createGain();
    if (bus.pan) bus.pan.value=clamp(offset*.63,-.83,.83);
    bus.connect(gain(ctx,this.fx,level));
    const tone=(f,to,len,g,delay=0,type='sine',attack=.004) =>
      this.voice(bus,now+delay,f,to,len,g,type,attack);
    const noise=(f,to,len,g,delay=0,q) => this.air(bus,now+delay,f,to,len,g,q);
    const bell=(f,delay=0,vol=.123) => {
      tone(f,f,.81,vol,delay);
      tone(f*2.01,f*2.008,.36,vol*.38,delay);
      tone(f*3.14,f*3.13,.21,vol*.24,delay);
    };
    const clank=(f,vol) => {
      tone(f,f*.64,.13,vol,0,'triangle');
      tone(f*3.21,f*3.12,.13,vol*.45);
      noise(2600,440,.149,vol*1.47);
    };
    switch (id) {
      case 'passage':
        clank(174,.15); noise(1806,128,.45,.29); tone(104,56,.54,.18);
        bell(293.66,.26,.074); break;
      case 'motor':
        clank(223,.15); tone(52,142,1.32,.15,0,'triangle',.3);
        noise(125,1090,1.09,.21); bell(440,1,.09); break;
      case 'sluice':
        clank(199,.11); noise(750,165,2.42,.57); noise(2110,210,1.35,.21,.19);
        tone(138,61,1.63,.12,.1,'triangle',.33); break;
      case 'whalesong':
        bell(658,0,.12); bell(659,.44,.053);
        for (const [offset,k] of [[1.23,1],[3.7,.75]]) {
          tone(104*k,217*k,2.23,.19,offset,'sine',.62);
          tone(208*k,438*k,2.11,.088,offset,'sine',.56);
          tone(217*k,147*k,1.57,.17,offset+1.62,'sine',.27);
          noise(440,214,1.86,.071,offset);
        }
        break;
      case 'chime': bell(notes[variant]); bell(notes[variant]/2,.02,.114); break;
      case 'answerBell': bell(notes[4],.61,.155); bell(notes[4]*2,.83,.078); break;
      case 'prism': bell(731); bell(1100,.094,.07); tone(322,647,.68,.088); break;
      case 'beaconOn':
        [220,329.63,440,587.33,880].forEach((f,i)=>bell(f,i*.17,.115));
        tone(110,111,2.78,.21,0,'sine',.42); break;
      case 'canopy':
        [4,2,0,1,3].forEach((j,i)=>bell(notes[j]*1.5,i*.26,.076)); break;
      case 'arcade':
        [392,523,659,784].forEach((f,i)=>tone(f,f,.115,.044,i*.098,'square')); break;
      case 'step':
        clank(183+variant*19+Math.random()*31,.067);
        noise(390,250,.087,.11); break;
      case 'land': clank(139,.16); tone(99,47,.24,.14); break;
      case 'jump': noise(330,1370,.24,.27); tone(140,385,.19,.049); break;
      case 'spring': bell(586); tone(320,680,.26,.102); break;
      case 'dash': noise(4600,290,.32,.44); tone(318,68,.26,.1,0,'triangle'); break;
      case 'pivot':
        clank(277,.17); tone(440,660,.12,.12,0,'triangle');
        tone(660,990,.13,.14,.12,'triangle'); noise(480,2100,.36,.18); break;
      case 'capacitor':
        tone(176,530,.7,.08,0,'triangle',.15);
        for (let i=0;i<3;i++) tone(540+90*i,396,.12,.08,i*.22); break;
      case 'breaker':
        clank(186,.16); tone(672,46,.6,.11,0,'triangle');
        noise(3520,132,.45,.2); bell(493,.38,.089); break;
      case 'discharge':
        tone(210,43,.36,.21,0,'triangle'); noise(3800,410,.35,.42);
        for (let i=0;i<4;i++) noise(7410,920,.085,.19,i*.075); break;
      case 'guard': clank(360,.13); bell(837,0,.06); break;
      case 'link': bell(440,0,.067); bell(661,.09,.061); tone(165,330,.27,.073); break;
      case 'parry': noise(7600,1100,.2,.28); bell(988); bell(1479,.045); break;
      case 'deflect':
        tone(160,38,.52,.25); noise(1700,140,.55,.31);
        tone(307,47,.48,.14,.04,'triangle'); bell(740,.19,.096); break;
      case 'dive':
        noise(1990,133,.3,.37); tone([310,946,582,419][variant],90,.22,.12);
        if (variant===2) clank(412,.11);
        if (variant===3) tone(142,558,.32,.082,.04);
        break;
      case 'bash': case 'wrench': case 'gravity': {
        const base={bash:192,wrench:412,gravity:271}[id]*(1+.13*variant);
        noise(base*6,190,.22,.33+.05*variant);
        tone(base,47,.216,.111,0,id==='gravity' ? 'sine' : 'triangle');
        if (id==='wrench') tone(1130,920,.185,.061);
        if (id==='gravity') tone(190,575,.39,.081,.04);
        break;
      }
      case 'pulse':
        tone(928+variant*78,156,.203,.158,0,'triangle'); noise(4000,112,.13,.19);
        if (variant===2) { tone(1540,194,.29,.12); tone(288,60,.26,.13); }
        break;
      case 'bunker':
        clank(133,.23); noise(3700,168,.42,.38);
        tone(142,34,.52,.39,0,'triangle');
        tone(92,39,.3,.26,.06);
        if (variant) { bell(438,.03,.115); bell(662,.08,.08); }
        break;
      case 'jet':
        noise(300,3400,.45,.38); noise(4100,830,.38,.22,.12);
        tone(118,650,.39,.18,0,'triangle'); tone(830,1600,.31,.065,.09);
        break;
      case 'deploy':
        clank(316,.14); noise(200,1700,.28,.16);
        tone(340,1140,.25,.081,.04,'triangle');
        [740,988,1480].forEach((f,i)=>tone(f,f,.11,.08,.12+i*.056)); break;
      case 'sentry':
        tone(1450,530,.099,.103,0,'triangle'); noise(1800,490,.089,.132); break;
      case 'recall':
        tone(988,420,.29,.079,0,'triangle'); tone(740,340,.2,.058,.09);
        noise(1400,340,.28,.105); break;
      case 'trigger': bell(1174,0,.1); bell(1568,.047,.066); break;
      case 'well':
        for (const mult of [1,1.5,2.006]) tone(58*mult,174*mult,1.37,.117/mult,0,'sine',.12);
        noise(112,2700,1.1,.19,0,3.5); bell(880,.08,.072); break;
      case 'bend':
        tone(420,1320,.26,.15); tone(1580,370,.24,.08,.032); break;
      case 'implode':
        noise(7200,230,.47,.35); tone(942,67,.46,.18);
        tone(155,34,.75,.24,.038,'triangle'); bell(587,.14,.09); break;
      case 'hit': case 'crush': case 'counter':
        clank(id==='hit' ? 210 : 157,.22);
        tone(id==='hit' ? 171 : 112,43,.235,.27);
        noise(1940,141,.19,.31); break;
      case 'block': clank(690,.16); tone(813,709,.23,.09); break;
      case 'brace':
        clank(242,.082);
        tone(474,316,.098,.08,.056,'triangle'); break;
      case 'latch':
        tone(1240,1220,.091,.066,.018);
        tone(820,811,.16,.075,.086); break;
      case 'springstep':
        noise(1560,4700,.17,.18); tone(337,740,.18,.093,0,'triangle');
        noise(880,168,.14,.23,.232); break;
      case 'jetstep':
        noise(570,4700,.17,.32); noise(2900,320,.29,.27,.088);
        tone(381,98,.32,.095,0,'triangle'); break;
      case 'ratchet':
        for (const d of [0,.068,.136]) {
          tone(260,143,.09,.106,d,'triangle');
          noise(2200,630,.091,.15,d);
        }
        tone(123,49,.29,.168,.21); break;
      case 'answer':
        tone(408,563,.132,.124,0,'triangle');
        tone(561,786,.24,.12,.102,'triangle');
        noise(235,1740,.33,.152); break;
      case 'vent':
        noise(2280,580,.39,.17); tone(568,326,.21,.065,0,'triangle'); break;
      case 'hurt': tone(276,56,.24,.19,0,'triangle'); noise(1060,85,.34,.5); break;
      case 'splash': noise(780,135,.89,.47); noise(1640,385,.67,.38,.07); break;
      case 'shutdown': tone(439,58,.83,.18,0,'triangle'); clank(227,.14); break;
      case 'collapse':
        tone(196,47,.45,.22,0,'triangle'); noise(1275,91,.53,.46);
        [306,243,430].forEach((f,i)=>tone(f,f*.36,.13,.113,.09+i*.11,'triangle')); break;
      case 'alarm': tone(487,683,.24,.12,0,'triangle'); clank(358,.112); break;
      case 'charge': tone(79,204,.75,.15,0,'triangle',.12); noise(204,1030,.84,.33); break;
      case 'sight': tone(730,732,.11,.106); tone(730,732,.11,.105,.15); tone(1030,1140,.27,.105,.53); break;
      case 'gun': noise(3340,460,.29,.31); tone(634,82,.28,.21,0,'triangle'); break;
      case 'swipe': noise(3500,280,.29,.43); break;
      case 'ram': case 'lunge': noise(740,74,.71,.61); tone(123,55,.75,.19); break;
      case 'brake': clank(193,.19); noise(2080,507,.39,.29); break;
      case 'hiss': noise(2140,4100,.77,.24); break;
      case 'steam': noise(710,3160,.83,.42); noise(3400,540,.68,.33,.22); break;
      case 'door': clank(151,.17); noise(142,610,.6,.45); clank(86,.09); break;
      case 'activate': case 'revive': bell(440); bell(659,.12); break;
      case 'sisu': [392,440,329.63].forEach((f,i)=>bell(f,i*.17)); break;
      case 'drone': bell(notes[variant]*2); bell(notes[variant+1]*2,.13); tone(761,1420,.33,.063,.28); break;
      case 'launch':
        this.hush=now+3.4;
        tone(55,147,2.38,.24,0,'triangle',1.36);
        noise(141,2600,1.86,.68,.22);
        tone(294,146.8,1.31,.1,1.04);
        bell(440,2.11,.06); break;
      case 'abyss':
        tone(110,46,1.69,.27,0,'sine',.26);
        tone(146,213,1.47,.09,.12,'triangle',.38);
        noise(1190,221,1.65,.43);
        [220,293.66,440].forEach((f,i)=>bell(f,i*.18,.071)); break;
      case 'talons':
        tone(246,369,.84,.115,0,'triangle',.17);
        noise(3310,933,.62,.21);
        [740,830,988].forEach((f,i)=>bell(f,.25+i*.19,.077)); break;
      case 'rend': clank(138,.2); noise(2300,91,.39,.51); tone(124,44,.43,.24); break;
      case 'undertow':
        tone(151,307,.89,.13,0,'sine',.32);
        tone(153,311,.88,.076,0,'sine',.32);
        noise(320,1900,.81,.22); break;
      case 'ripple':
        noise(4600,320,.68,.44);
        tone(1174,227,.67,.14); tone(187,55,.74,.18); break;
      case 'echo':
        bell(659); bell(988,.12); tone(880,163,.67,.132,.19);
        noise(3200,168,.52,.36,.2); break;
      case 'witness': [392,293.66,220].forEach((f,i)=>tone(f,f*.96,.98,.12,i*.28,'sine',.11)); break;
      case 'vacuum': tone(103,29,.7,.29); noise(2430,120,.71,.38); break;
      case 'sever':
        tone(635,114,.55,.115,0,'triangle');
        noise(4200,123,1.09,.51); tone(54,109,1.18,.24,.08,'sine',.12);
        [659,493,329].forEach((f,i)=>bell(f,.26+i*.12,.112)); break;
      case 'seal':
        this.hush=now+1.96;
        tone(147,36,1.38,.28); noise(2540,130,1.4,.41);
        [220,329.63,440,659,880].forEach((f,i)=>bell(f,.22+i*.164,.102)); break;
      case 'unlock': bell(659); bell(880,.064); break;
      case 'wake': tone(68,83,1.53,.3,0,'triangle',.28); noise(460,104,1,.4); break;
      case 'shatter':
        clank(126,.19); tone(96,31,1.1,.29); noise(2390,177,.86,.46);
        [1318,987,740,494].slice(0,variant===2 ? 2 : 4).forEach((f,i)=>{
          tone(f,f*.52,.48,.11,.21+i*.115,'triangle');
          noise(5870,790,.28,.22,.25+i*.115);
        });
        tone(73,147,1.06,.18,.35,'triangle',.18); break;
      case 'launchHammer':
        clank(178,.16); noise(231,2110,.64,.47,.09);
        tone(67,229,.77,.151,0,'triangle',.14);
        tone(660,92,.39,.15,.66); break;
      case 'forge':
        [73.4,110,146.83,220,293.66].forEach((f,i)=>
          tone(f,f*2,1.74-i*.16,.12-i*.015,i*.16,'triangle',.51));
        noise(319,1830,1.76,.36); break;
      case 'ignition':
        tone(142,29,1.16,.33); noise(6820,189,.96,.56);
        noise(960,123,1.21,.54); tone(196,57,.83,.16,.08,'triangle'); break;
      case 'beamAim': tone(184,970,.93,.14,0,'triangle',.28); break;
      case 'beam': tone(142,74,.53,.2,0,'triangle'); noise(2800,612,.63,.57); break;
      case 'shockwave': tone(176,47,.76,.38); noise(1060,128,.72,.5); break;
      case 'five': notes.forEach((f,i)=>bell(f*1.5,i*.112,.085)); break;
      case 'rain': noise(4510,260,.63,.36); tone(193,57,.56,.22); break;
      case 'spike': clank(246-variant*21,.14); noise(5600,140,.32,.26); break;
      case 'silence':
        this.hush=now+2.3; tone(145,37,1.42,.29);
        [183,122,84].forEach((f,i)=>{
          const delay=.49+i*.48;
          tone(f,35,.57,.21,delay); noise(1070,164,.39,.35,delay);
        });
        bell(440,1.66,.079); break;
    }
  }
}
