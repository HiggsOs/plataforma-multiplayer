import { btn,h } from '../core/dom.js';
import { T } from '../game/tiles.js';
import { center,feet } from './techniques.js';
import { stages,available,chapter,later } from './route.js';
import { passages,finds,has,ready } from './districts.js';
import { roomName,waypoints,objective } from './explore.js';
import { insignia } from './instruments.js';
import { ink,glowBlue,place,line,box,disc,ring,glow } from './paint.js';

const ivory='#fff2cf',gold='#ffbe79',dim='#8da7ae',aqua=glowBlue;
const labels={dock:'Muelle',market:'Mercado',pumps:'Bombas',hold:'Bodega',light:'Faro',
  garden:'Jardín',rail:'Estación',archive:'Archivo',tower:'Torre',lookout:'Último turno'};
const areas=[
  ['dock','market','pumps','hold','light'],
  ['dock','garden','rail','archive','tower','lookout'],
];
const layout=[[.115,.49],[.34,.22],[.34,.76],[.605,.49],[.866,.22],[.866,.76]];
const upright=[[.5,.1],[.19,.34],[.79,.34],[.5,.56],[.19,.82],[.79,.82]];
const entryColor=(open,goal)=>open ? goal ? aqua : ivory : gold;
const circle=Math.PI*2;

function text(c,s,x,y,size,color) {
  c.font='650 '+size+'px system-ui';
  c.textAlign='center'; c.textBaseline='middle';
  c.fillStyle=color;
  c.fillText(s,x,y);
}

function grid(c,width,height) {
  const gap=34;
  for (let y=height/2%gap;y<height;y+=gap) line(c,'#5978792e',1,0,y,width,y);
  for (let x=width/2%gap;x<width;x+=gap) line(c,'#5978792e',1,x,0,x,height);
  const r=Math.min(width,height)*.44;
  place(c,width*.58,height*.54);
  for (const f of [.33,.96,1,1.25]) ring(c,0,0,r*f,r*f,'#99ccc31e',.9);
  for (let k=0;k<72;k++) {
    c.rotate(circle/72);
    line(c,'#99ccc329',1,r*.96,0,k%6 ? r*.98 : r*1.02,0);
  }
  c.restore();
}

function network(c,w,width,height,select) {
  const s=w.progress, current=w.room || 'dock', tall=width<height;
  const points={},goals=waypoints(w);
  const size=width<550 || height<250 ? 12 : 15;
  const radius=height<230 ? 12 : Math.min(25,Math.max(17,width/34));
  const active=new Set([current,'dock']);
  for (const [i,id] of areas[w.zone].entries()) {
    const [x,y]=(tall ? upright : layout)[i];
    if (has(s,id)) active.add(id);
    points[id]={x:x*width,y:y*(height-20)+5,id};
  }
  const mapped=new Set(active), edges=new Set();
  c.save();
  for (const link of passages) {
    if (chapter(link.at)!==w.zone || later(link.at,s.step)) continue;
    if ((link.id==='break' || link.id==='cabin') && !has(s,'ticket') && !has(s,'lookout')) continue;
    if (link.id==='resonance' && !has(s,'chime')) continue;
    const [a,b]=link.ends.map(e=>points[e.room]);
    if (!active.has(a.id) && !active.has(b.id)) continue;
    const key=[a.id,b.id].sort().join();
    const open=available(s,link);
    if (edges.has(key) || !open && link.ends.some(e=>e.room==='dock')) continue;
    edges.add(key);
    mapped.add(a.id); mapped.add(b.id);
    const color=open ? active.has(a.id) && active.has(b.id) ? '#77cabe' : '#98b7ba' : '#dd9f67';
    c.setLineDash(open && active.has(a.id) && active.has(b.id) ? [] : [5,7]);
    // Las conexiones largas del muelle rodean el ramal en vez de cruzarlo.
    const fromDock=a.id==='dock' ? b.id : b.id==='dock' ? a.id : null;
    const outer=fromDock==='light'||fromDock==='tower', inner=fromDock==='hold'||fromDock==='archive';
    const bypass=a.id==='rail' && b.id==='lookout';
    if (outer || inner || bypass) {
      const f=bypass ? .96 : outer ? .04 : .52;
      c.beginPath();
      c.moveTo(a.x,a.y);
      if (tall) c.bezierCurveTo(f*width,a.y,f*width,b.y,b.x,b.y);
      else c.bezierCurveTo(a.x,f*height,b.x,f*height,b.x,b.y);
      c.strokeStyle=color; c.lineWidth=2; c.stroke();
    } else line(c,color,2,a.x,a.y,b.x,b.y);
    if (!open) {
      const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
      c.setLineDash([]); disc(c,x,y,8,ink,color);
      box(c,x-3,y-1,6,5,color,1); ring(c,x,y-1,2,3,color,1.2,0,Math.PI,circle);
    }
  }
  c.restore();
  const hits=[];
  for (const p of Object.values(points)) {
    const {id,x,y}=p;
    if (!mapped.has(id)) continue;
    const here=id===current, visited=active.has(id);
    const next=w.exits.some(d=>goals.includes(d.id) && d.target.room===id);
    const color=here || next ? aqua : visited ? ivory : dim;
    if (here) {
      glow(c,x,y,radius*2.8,color,.27);
      ring(c,x,y,radius+6,radius+6,color,1);
    }
    disc(c,x,y,radius,here ? aqua : ink,color,1.6);
    const scale=radius/13;
    place(c,x,y,0,scale,scale);
    insignia(c,id,here ? ink : color);
    c.restore();
    const y1=y+radius+size+4;
    const title=labels[id];
    c.font='650 '+size+'px system-ui';
    const hw=c.measureText(title).width/2+7;
    box(c,x-hw,y1-size*.77,2*hw,size*1.6,ink,3);
    text(c,title,x,y1,size,color);
    hits.push({x,y,id,hw});
  }
  return (x,y)=>{
    const hit=hits.find(p=>Math.abs(p.x-x)<Math.max(radius+5,p.hw) && y>p.y-radius-7 && y<p.y+radius+29);
    if (hit) select(hit.id);
  };
}

function floorplan(c,w,width,height) {
  const {w:cols,h:rows}=w.level, compact=width<550;
  const goals=waypoints(w), step=stages[w.progress.step];
  const xScale=(width-48)/cols,yScale=Math.min((height-50)/rows,Math.max(xScale*2.2,13));
  const x=u=>24+xScale*u, y=v=>height/2+(v-rows/2)*yScale;
  for (const [a,b,n] of w.segments) {
    line(c,'#587682',6,x(a),y(b)+1,x(a+n),y(b)+1);
    line(c,ivory,1.7,x(a),y(b)-1,x(a+n),y(b)-1);
  }
  for (const g of w.gates) if (!g.open) line(c,gold,2,x(g.x),y(g.y),x(g.x),y(g.y)-27);
  for (const car of w.platforms) {
    c.setLineDash([3,5]);
    line(c,'#8ddbd3',1,x(car.left/T),y(car.y/T)-3,x(car.right/T+3),y(car.y/T)-3);
    c.setLineDash([]);
    line(c,aqua,4,x(car.x/T),y(car.y/T),x((car.x+car.w)/T),y(car.y/T));
  }
  const points=w.exits.slice();
  for (const d of w.devices) if (d.breaker) {
    const color=has(w.progress,d.id) ? dim : gold;
    place(c,x(d.x),y(d.y)-12);
    disc(c,0,0,9,ink,color);
    line(c,color,2,2,-6,-3,0,3,0,-2,6);
    c.restore();
  }
  for (const d of w.devices) if (goals.includes(d.id)) points.push(d);
  if (!w.room && !w.progress.free && step.x!=null && ready(w.progress)) points.push({x:step.x+.5,y:step.y});
  for (const d of points) {
    const color=entryColor(d.open!==false,goals.includes(d.id));
    const a=x(d.x), b=y(d.y)-13;
    if (d.target) {
      disc(c,a,b,10,ink,color,1.2);
      place(c,a,b); insignia(c,d.target.room,color); c.restore();
      if (!compact && w.room) text(c,labels[d.target.room],a,b-22,12,color);
    } else {
      place(c,a,b,Math.PI/4);
      box(c,-5,-5,10,10,aqua,1,ink);
      c.restore();
    }
  }
  for (const p of w.players) {
    const a=x(center(p)/T),b=y(feet(p)/T);
    if (p.aid) {
      disc(c,a,b,9,ink,gold);
      line(c,gold,2,-5+a,b,5+a,b);
      line(c,gold,2,a,b-5,a,b+5);
      continue;
    }
    if (p.dead) continue;
    disc(c,a,b,6,p.color,ivory,2);
    ring(c,a,b,10,10,p.color,1.2);
  }
}


// Una pausa real: se dibuja al abrir, cambiar la pestaña o redimensionar.
// En el plano local se muestran operativos, pasos y el objetivo, sin delatar
// la posición de los recuerdos que nadie ha encontrado todavía.
export function openChart(app,w,resume,travel) {
  const current=w.room || 'dock';
  let page=w.room ? 1 : 0, previous='', hit;
  const found=Object.keys(finds).filter(id=>has(w.progress,id));
  const canvas=h('canvas',{role:'img','aria-label':'Plano de Puerto Áureo'});
  const heading=h('h2',{},roomName(current,w.zone));
  const info=h('p',{'aria-live':'polite'});
  const list=h('div',{className:'logbook'},Object.entries(finds).map(([id,name],i)=>
    h('span',{className:has(w.progress,id) ? 'found' : ''},
      h('b',{},String(i+1).padStart(2,'0')),has(w.progress,id) ?
        name+(id==='arcade' && w.progress.record ? '  ·  '+w.progress.record : '') : '· · ·')));
  const tabs=['Puerto','Zona','Hallazgos  '+found.length+'/'+Object.keys(finds).length].map((label,i)=>
    btn(label,()=>choose(i),{'aria-pressed':false}));
  function choose(index) {
    page=(index+tabs.length)%tabs.length;
    previous='';
    tabs.forEach((el,i)=>el.setAttribute('aria-pressed',page===i));
    canvas.hidden=page===2;
    list.hidden=page!==2;
    heading.textContent=roomName(current,w.zone);
    info.textContent=page===2 ? 'Los recuerdos encontrados acompañan a la unidad.' : objective(w.progress,w.room);
    draw();
  }
  function select(id) {
    if (id===current) return choose(1);
    heading.textContent=roomName(id,w.zone);
    const here=w.exits.filter(d=>d.target.room===id);
    const exit=here.find(d=>d.open);
    const lead=w.players.find(p=>!p.dead);
    if (exit && lead) {
      const dist=exit.x-center(lead)/T;
      const up=exit.y-feet(lead)/T;
      info.textContent='Acceso desde aquí  ·  '+(Math.abs(dist)<1.2 ? 'en tu posición' : dist<0 ? 'a la izquierda' : 'a la derecha')+
        (Math.abs(up)>1 ? up>0 ? ', abajo' : ', arriba' : '');
    } else info.textContent=here.length ? 'Acceso cerrado  ·  '+objective(w.progress,w.room) :
      has(w.progress,id) ? 'Zona visitada' : 'Por explorar';
  }
  function draw() {
    if (page===2) return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const ratio=Math.min(2,devicePixelRatio || 1),key=[width,height,ratio,page].join();
    if (!width || !height || key===previous) return;
    previous=key;
    canvas.width=width*ratio; canvas.height=height*ratio;
    const c=canvas.getContext('2d');
    c.scale(ratio,ratio);
    c.lineCap=c.lineJoin='round';
    grid(c,width,height);
    if (page===0) hit=network(c,w,width,height,select);
    else { hit=null; floorplan(c,w,width,height); }
  }
  canvas.addEventListener('click',e=>hit?.(e.offsetX,e.offsetY));
  app.ui(h('div',{className:'sf curtain atlas'},
    h('section',{className:'chart',role:'dialog','aria-label':'Mapa del puerto'},
      h('header',{},h('div',{},h('small',{},'Puerto Áureo   /   '+(w.zone ? '2619' : '2472')),heading),
        w.progress.free && btn('Ir a '+(w.zone ? '2472' : '2619'),travel),
        btn('Volver  ×',resume,{'aria-label':'Cerrar mapa'})),
      h('nav',{'aria-label':'Vista del mapa'},tabs),canvas,list,info)));
  choose(page);
  return {draw,change:dir=>choose(page+dir)};
}
