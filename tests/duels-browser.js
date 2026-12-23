import assert from 'node:assert/strict';
import { practice } from '../src/campaign/duels.js';
import { driveDuel } from './duel-pilot.js';

// Reproduce la misma secuencia de pulsaciones a través de la escena y del
// selector reales. El servidor no necesita publicar el directorio de pruebas.
function commands(step,expert=false) {
  const w=practice(step,[{char:0,device:'kbL'}],expert);
  const result=[];
  driveDuel(w,(_,controls)=>{
    const {held}=controls.get('kbL');
    result.push(Object.keys(held).filter(key=>held[key]));
  });
  return result;
}

async function exercise(games) {
  const {CampaignScene}=await import('/src/campaign/scene.js');
  const {saveKey}=await import('/src/campaign/route.js');
  const original=localStorage.getItem(saveKey);
  const sentinel=JSON.stringify({step:'end',anchor:'civil',k17:'sisu',rescued:7});
  localStorage.setItem(saveKey,sentinel);
  const root=document.getElementById('ui');
  const canvas=document.createElement('canvas');
  canvas.width=800; canvas.height=450;
  const ctx=canvas.getContext('2d');
  const view={w:800,h:450,dpr:1,inset:null};
  let command={held:{},pressed:{}};
  const input={ctrl:()=>command,keyPressed:()=>false,isTouch:false,devices:()=>['kbL'],
    touchEl:document.getElementById('touch'),showTouch(){}};
  const scene=CampaignScene({duels:true});
  const app={ui:(...items)=>root.replaceChildren(...items),input};
  const tap=text=>[...root.querySelectorAll('button')].find(el=>el.innerText.includes(text)).click();
  const results=[];
  function tick(buttons,i) {
    const held=Object.fromEntries(buttons.map(k=>[k,true]));
    command={held,pressed:Object.fromEntries(buttons.map(k=>[k,!command.held[k]]))};
    scene.update(1/60);
    if (i%30===0) scene.render(ctx,view);
    if (localStorage.getItem(saveKey)!==sentinel) throw Error('Duelos alteró el guardado');
  }
  try {
    scene.enter(app);
    scene.render(ctx,view);
    for (const [step,expert,frames] of games) {
      tap(expert ? 'Desafío' : 'Normal');
      root.querySelector('.duel-card.'+step).click();
      root.querySelector('[aria-label="Pausa"]').click();
      tap('Reintentar');
      for (let i=0;i<3000 && !root.querySelector('.result');i++) tick(i<55 ? ['right','power'] : ['power'],i);
      results.push(root.querySelector('.result h2')?.textContent);
      tap('Reintentar');
      frames.forEach(tick);
      results.push(root.querySelector('.result h2')?.textContent);
      tap('Repetir duelo');
      root.querySelector('[aria-label="Pausa"]').click();
      tap('Elegir otro rival');
    }
    return results;
  } finally {
    scene.exit();
    if (original===null) localStorage.removeItem(saveKey);
    else localStorage.setItem(saveKey,original);
  }
}

export async function testDuels(tab) {
  const runs=['witness','prototype'].flatMap(step=>[false,true].map(expert=>[step,expert,commands(step,expert)]));
  const result=await tab.ev('('+exercise.toString()+')('+JSON.stringify(runs)+')');
  assert.deepEqual(result,runs.flatMap(([,expert])=>['Equipo caído',expert ? 'Desafío superado' : 'Duelo superado']));
  console.log('✓ el selector, las derrotas y las victorias en Normal y Desafío conservan el guardado');
}
