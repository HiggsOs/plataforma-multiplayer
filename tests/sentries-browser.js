import assert from 'node:assert/strict';
import { attempt } from './sentry-pilot.js';

async function exercise(cases) {
  const [{CampaignScene},{Input},{saveKey}]=await Promise.all([
    import('/src/campaign/scene.js'),import('/src/core/input.js'),import('/src/campaign/route.js'),
  ]);
  const root=document.getElementById('ui'), touch=document.getElementById('touch');
  const input=new Input(touch);
  const app={input,ui:(...children)=>root.replaceChildren(...children.filter(Boolean))};
  const scene=CampaignScene({patrols:true,duels:true});
  const canvas=document.createElement('canvas'), view={w:720,h:405,dpr:1,inset:null};
  canvas.width=view.w; canvas.height=view.h;
  const c=canvas.getContext('2d');
  const old=localStorage.getItem(saveKey);
  const saved=JSON.stringify({step:'seal',fallen:{0:10,1:41,2:65}});
  localStorage.setItem(saveKey,saved);
  const action={power:'KeyE',down:'KeyS',left:'KeyA',right:'KeyD',menu:'KeyC',reset:'KeyR',dash:'ShiftLeft'};
  const results=[];
  let held=[];
  function tick(keys=[],draw=false) {
    for (const [name,code] of Object.entries(action)) {
      const down=keys.includes(name);
      if (held.includes(name)===down) continue;
      if (input.isTouch) {
        touch.querySelector('[data-a='+name+']').dispatchEvent(new PointerEvent(down ? 'pointerdown' : 'pointerup'));
      } else window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup',{code}));
    }
    held=keys;
    input.poll();
    scene.update(1/60);
    if (draw) scene.render(c,view);
    if (localStorage.getItem(saveKey)!==saved) throw Error('El ensayo modificó la campaña');
  }
  function play(keys) {
    keys.forEach((command,i)=>tick(command,i%8===0));
    for (let i=0;i<100 && !root.querySelector('.result');i++) tick();
    results.push(root.querySelector('.result h2')?.textContent);
    tick();
  }
  const button=label=>{
    const el=[...root.querySelectorAll('button')].find(b=>b.textContent===label);
    if (!el) throw Error('Falta '+label+' en '+root.textContent+' después de '+results.join(' / '));
    el.click();
  };
  try {
    scene.enter(app);
    tick([],true);
    tick(['menu']);
    if (!root.querySelector('.duel-card.prototype')) throw Error('Falta la vuelta a los jefes');
    tick(); tick(['menu']); tick();
    for (const {kind,char,win,loss} of cases) {
      if (kind==='shield') { tick(['dash']); tick(); }
      input.isTouch=kind==='shield';
      root.querySelectorAll('.operators button')[char].click();
      tick([],true);
      root.querySelector('.patrols .'+kind).click();
      root.querySelector('[aria-label="Pausa"]').click();
      button('Reintentar');
      if (!input.isTouch) tick(['reset']);
      play(loss);
      button('Reintentar');
      play(win);
      if (!root.querySelector('.result').textContent.includes('0 golpes recibidos')) throw Error('Marcador incorrecto');
      button('Repetir duelo');
      root.querySelector('[aria-label="Duelos"]').click();
    }
  } finally {
    scene.exit();
    if (old===null) localStorage.removeItem(saveKey); else localStorage.setItem(saveKey,old);
  }
  return results;
}

export async function testSentries(tab) {
  const cases=['watch','gun','shield'].map((kind,i)=>{
    const char=[2,1,0][i];
    return {kind,char,win:attempt(kind,char,'parry').inputs,loss:attempt(kind,char,'hold').inputs};
  });
  const output=await tab.ev('('+exercise.toString()+')('+JSON.stringify(cases)+')');
  assert.deepEqual(output,cases.flatMap(()=>['Equipo caído','Duelo superado']));
  console.log('✓ tres centinelas con teclado y controles táctiles, derrota, reintento, victoria y guardado intacto');
}
