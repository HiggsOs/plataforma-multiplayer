import assert from 'node:assert/strict';

async function exercise() {
  const [{CampaignScene},{Input},{saveKey},{createMission},{drawMission},{passages,marks},{drawEnemy}]=await Promise.all([
    import('/src/campaign/scene.js'),import('/src/core/input.js'),import('/src/campaign/route.js'),
    import('/src/campaign/story.js'),import('/src/campaign/view.js'),import('/src/campaign/districts.js'),
    import('/src/campaign/machines.js'),
  ]);
  const root=document.getElementById('ui'),touch=document.getElementById('touch');
  const input=new Input(touch);
  const app={input,ui:(...els)=>root.replaceChildren(...els.filter(Boolean))};
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  const previous=localStorage.getItem(saveKey);
  const save=()=>JSON.parse(localStorage.getItem(saveKey));
  const view={w:780,h:420,dpr:1,inset:null};
  let depth=0;
  for (const [method,d] of [['save',1],['restore',-1]]) {
    const real=c[method].bind(c);
    c[method]=()=>{depth+=d;real();};
  }
  const tick=(n=1)=>{
    for (let i=0;i<n;i++) {
      input.poll();
      scene.update(1/60);
    }
    scene.render(c,view);
    if (depth!==0) throw Error('Desbalance en el lienzo');
  };
  const press=code=>{
    window.dispatchEvent(new KeyboardEvent('keydown',{code}));tick();
    window.dispatchEvent(new KeyboardEvent('keyup',{code}));tick();
  };
  const click=selector=>root.querySelector(selector).click();
  const enter=data=>{
    localStorage.setItem(saveKey,JSON.stringify(data));
    scene=CampaignScene();scene.enter(app);
    click('.actions .primary');tick(3);
  };
  const log=[];
  let scene;
  try {
    input.isTouch=false;
    enter({step:'lock',entry:'bazaar0'});
    press('KeyS');tick(10);
    press('KeyM');tick(40);
    if (!root.querySelector('.chart') || save().entry!=='bazaar0') throw Error('El mapa no pausó el cruce');
    press('Escape');tick(47);
    log.push(save().entry);
    press('KeyM');
    log.push(root.querySelector('.chart h2').textContent);
    press('ArrowRight');
    if (root.querySelector('.logbook').hidden) throw Error('Falta la bitácora');
    press('KeyM');tick(2);
    scene.exit();
    input.isTouch=true;
    enter({step:'end',anchor:'civil',k17:'sisu',marks:['chime']});
    click('.end button');tick(4);
    const down=touch.querySelector('[data-a=down]');
    down.dispatchEvent(new PointerEvent('pointerdown'));
    down.dispatchEvent(new PointerEvent('pointerup'));
    tick(43);
    log.push(save().visits[0]);
    click('.map-toggle');tick();
    click('.chart header button');tick();
    down.dispatchEvent(new PointerEvent('pointerdown'));
    down.dispatchEvent(new PointerEvent('pointerup'));
    tick(42);
    log.push(save().visits[1],save().step,save().k17);
    click('.map-toggle');tick();
    click('.chart header button');tick();
    click('.map-toggle');tick();
    log.push(root.querySelector('.chart h2').textContent);

    for (const size of [[1100,640],[375,812],[760,360]]) {
      [canvas.width,canvas.height]=size;
      const view={w:size[0],h:size[1],dpr:1,inset:size[0]<800 ? {b:159} : null};
      const rooms=new Set();
      for (const link of passages) for (const [i,end] of link.ends.entries()) {
        if (rooms.has(end.room)) continue;
        rooms.add(end.room);
        const w=createMission({step:link.at,anchor:'civil',k17:'sisu',marks:[...marks],entry:link.id+i},
          [{char:i,device:'touch'}]);
        drawMission(c,view,w,null,true);
        // El núcleo abierto usa un degradado radial que requiere coordenadas finitas.
        if (w.room) for (const e of w.enemies) {
          drawEnemy(c,{...e,state:'recover',duration:1,elapsed:.5},1,true);
        }
        if (depth!==0) throw Error('Desbalance del lienzo en '+end.room);
      }
      log.push(rooms.size);
    }
  } finally {
    scene?.exit();
    if (previous==null) localStorage.removeItem(saveKey);
    else localStorage.setItem(saveKey,previous);
  }
  return log;
}

export async function testExploration(tab) {
  const result=await tab.ev('('+exercise.toString()+')()');
  assert.deepEqual(result,['bazaar1','Mercado de faroles','bazaar1','grove1','end','sisu','Mercado de faroles',10,10,10]);
  console.log('✓ mapa, pausa, guardado y exploración libre en ambas épocas, con teclado y táctil en tres formatos');
}
