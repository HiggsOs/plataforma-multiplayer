import assert from 'node:assert/strict';

// Se ejecuta en Chromium con la entrada, la escena y los lienzos reales.
// Solo se simula la lectura del mando, sin depender de hardware conectado.
async function exercise() {
  const [{CampaignScene},{Input},{kits},{saveKey}]=await Promise.all([
    import('/src/campaign/scene.js'),import('/src/core/input.js'),
    import('/src/campaign/techniques.js'),import('/src/campaign/route.js'),
  ]);
  const root=document.getElementById('ui'), touch=document.getElementById('touch');
  const input=new Input(touch);
  input.isTouch=true;
  const controller={buttons:Array.from({length:16},()=>({pressed:false})),axes:[0,0]};
  const pad=Object.getOwnPropertyDescriptor(navigator,'getGamepads');
  Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[controller]});
  const app={input,ui:(...els)=>root.replaceChildren(...els.filter(Boolean))};
  const saved=localStorage.getItem(saveKey);
  const sentinel=JSON.stringify({step:'prototype',anchor:'civil',k17:'left'});
  localStorage.setItem(saveKey,sentinel);
  const canvas=document.createElement('canvas');
  canvas.width=840;canvas.height=472;
  const view={w:840,h:472,dpr:1,inset:null};
  const c=canvas.getContext('2d'), actual=c.fillText.bind(c);
  let labels=[];
  c.fillText=(s,...args)=>{labels.push(String(s));actual(s,...args);};
  const scene=CampaignScene({training:true,duels:true});
  const output=[];
  const key=(name,down)=>window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code:name}));
  const simulate=(device,action,down)=>{
    if (device==='pad0') controller.buttons[action==='hit'?1:3].pressed=down;
    else if (device==='touch') {
      const a=action==='hit'?'power':'special';
      touch.querySelector('[data-a='+a+']').dispatchEvent(new PointerEvent(down?'pointerdown':'pointerup'));
    } else key((device==='kbL'?{hit:'KeyE',special:'KeyQ'}:{hit:'Comma',special:'KeyM'})[action],down);
  };
  const tick=()=>{
    input.poll();
    scene.update(1/60);
    labels=[];
    scene.render(c,view);
    if (localStorage.getItem(saveKey)!==sentinel) throw Error('La práctica modificó el guardado');
  };
  try {
    scene.enter(app);
    if (touch.querySelector('[data-a=special]').hidden) throw Error('Falta el botón de especial');
    for (const [i,device] of ['kbL','kbR','pad0','touch'].entries()) {
      key('Digit'+(i+1),true); tick(); key('Digit'+(i+1),false); tick();
      let complete=false;
      for (let f=0;f<310;f++) {
        const action=kits[i].keys[Math.floor(f/14)];
        if (action && f%14===0) {
          simulate(device,action,true);
          if (device==='touch') simulate(device,action,false);
        }
        if (action && f%14===1 && device!=='touch') simulate(device,action,false);
        tick();
        if (labels.includes('Combo completo')) complete=true;
      }
      output.push([complete,labels[labels.indexOf('IMPACTOS')-1],labels[labels.indexOf('DAÑO')-1]]);
    }
    root.querySelector('[aria-label="Pausa"]').click();
    root.querySelector('.pause button').click();
    tick();
    root.querySelector('[aria-label="Duelos"]').click();
    tick();
    root.querySelector('.training-link').click();
    tick();
  } finally {
    scene.exit();
    if (saved===null) localStorage.removeItem(saveKey); else localStorage.setItem(saveKey,saved);
    if (pad) Object.defineProperty(navigator,'getGamepads',pad); else delete navigator.getGamepads;
  }
  if (!touch.querySelector('[data-a=special]').hidden || input.campaign) throw Error('El control especial sigue en PMaker');
  return output;
}

export async function testCombat(tab) {
  const result=await tab.ev('('+exercise.toString()+')()');
  assert.deepEqual(result,[[true,'3','56'],[true,'6','52'],[true,'8','66'],[true,'5','59']]);
  console.log('✓ combos completos en los dos teclados, mando simulado y pantalla táctil, con guardado independiente');
}
