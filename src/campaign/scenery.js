import * as THREE from '../../node_modules/three/build/three.module.js';
import { shipParts } from './peregrina.js';
import { T } from '../game/tiles.js';
import { stages } from './route.js';

const iron = 0x162e39, dark = 0x0b1c2a;

export function createScenery() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) return null;
  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 140);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x244b5b,.018);
  const sun = new THREE.DirectionalLight(0xffdfbb, 2.8);
  sun.position.set(-5, 8, -4);
  scene.add(sun, new THREE.HemisphereLight(0xc5e2ff, 0x59688a, 1.45));
  const cube = new THREE.BoxGeometry();
  const paint = new THREE.MeshLambertMaterial({flatShading:true});
  const beacon = new THREE.MeshBasicMaterial({ color: 0x76fff2 });
  const ships = shipParts();
  const alarm = new THREE.MeshBasicMaterial({color:0xff701b});
  const rim = new THREE.DirectionalLight(0x86cfff,1.22);
  rim.position.set(8,2,3);
  scene.add(rim);

  const stage = new THREE.Group();
  scene.add(stage);
  let wreck;
  // Agrupar los cientos de vigas y paneles por geometría y material.
  function assemble(parent, build, lamp=beacon) {
    const batches = new Map();
    const part = (x,y,z,w,h,d,color,rz=0,geo=cube,ry=0) => {
      const key = color === null ? lamp.id + ':' + geo.id : geo;
      if (!batches.has(key)) batches.set(key, []);
      const matrix = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0,ry,rz,'ZYX'));
      matrix.scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z);
      batches.get(key).push({ matrix, color, geo });
    };
    build(part);
    for (const parts of batches.values()) {
      const lit = parts[0].color === null;
      const mesh = new THREE.InstancedMesh(parts[0].geo, lit ? lamp : paint, parts.length);
      parts.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix);
        if (!lit) mesh.setColorAt(i, new THREE.Color(color));
      });
      parent.add(mesh);
    }
  }

  function peregrina(x, y, z, damaged) {
    const ship = new THREE.Group();
    ship.position.set(x,y,z);
    ship.rotation.order='ZXY';
    ship.rotation.set(.32,damaged ? .76 : -.72,damaged ? -.31 : 0);
    ship.scale.setScalar(damaged ? .65 : .76);
    stage.add(ship);
    assemble(ship, part => ships.build(part,damaged), damaged ? alarm : beacon);
    return ship;
  }

  // Proyectar el escape desde cada tobera para que siga el cabeceo y el paralaje.
  const point = new THREE.Vector3();
  function exhaust(ctx, w, h, time,launch) {
    ctx.save();
    const engine=launch ? docked : wreck;
    for (const side of [-1,1]) {
      point.set(-4.71,.02,side*2.48).applyMatrix4(engine.matrixWorld).project(camera);
      const x = (1+point.x)*w/2, y = (1-point.y)*h/2;
      const r = Math.min(h,w)*(launch ? .087 : .041);
      if (launch) {
        const jet=ctx.createLinearGradient(x,y,x-r*1.5,y+5*r);
        jet.addColorStop(0,'#e8fff7'); jet.addColorStop(.22,'#67fafacc'); jet.addColorStop(1,'#2de4ed00');
        ctx.beginPath(); ctx.moveTo(x-r*.23,y); ctx.lineTo(x+r*.23,y);
        ctx.lineTo(x-r*1.65,y+r*5.5); ctx.fillStyle=jet; ctx.fill();
        continue;
      }
      const glow = ctx.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,'#ffdc94');
      glow.addColorStop(.24,'#ff650591');
      glow.addColorStop(1,'#ff380000');
      ctx.fillStyle=glow; ctx.fillRect(x-r,y-r,r*2,r*2);
      for (let i=0;i<22;i++) {
        const life=(i/22+time*.64)%1;
        const dx = life*r*(3+Math.sin(i*72));
        const dy = dx*.26 + life*r*Math.sin(i*47+side)*.8;
        ctx.globalAlpha = 1-life;
        ctx.fillStyle = i%4 ? '#ffa448' : '#fff0ba';
        ctx.fillRect(x-dx,y-dy,r*.077,r*.028);
      }
      ctx.globalAlpha=1;
    }
    ctx.restore();
  }

  // La Peregrina amarrada y la que vuelve averiada ocupan la segunda
  // línea de atraque. La bruma las separa del plano jugable, en tinta.
  sun.color.setHex(0xffcd98);
  const docked=peregrina(3,-5.91,-14,false);
  wreck=peregrina(12.7,-1.71,-17,true);
  assemble(stage,part => {
    part(3,-6.84,-14,8.6,.16,2.6,iron);
    part(3,-7.02,-14,7.8,.29,2.6,dark);
    part(3,-7.14,-14,7.73,.047,2.64,0x93664e);
    for (const x of [-.2,1,5,6.2]) {
      part(x,-14,-14,.21,14,1.4,dark);
      part(x-.06,-14,-13.27,.055,14,.055,0x5d625c);
      part(x,-7.66,-14,.13,1.91,.31,iron,x<3 ? .88 : -.88);
      part(x,-7.45,-14,.32,.24,1.45,iron);
      part(x,-10.2,-14,.32,.24,1.45,iron);
    }
    part(3,-10.2,-14,6.65,.14,1.4,dark);
    for (let i=0;i<12;i++) part(3.2-i*.116,-10.33-i*.16,-13.14,.37,.06,.62,dark);
    for (const x of [-.73,2.95,6.73]) part(x,-6.86,-12.65,.27,.06,.04,null);
    for (const x of [-.96,6.96]) {
      part(x,-5.4,-14,.11,3.1,.14,iron);
      part(x,-3.84,-14,.11,.16,.11,null);
      part(x,-4.33,-14,.18,.46,.25,0xa7684a);
      part(x+(x<3 ? .32 : -.32),-6.06,-14,.04,1.8,.04,iron,x<3 ? .4 : -.4);
    }
  });
  return {
    draw(ctx, view, cam, progress, t,launch) {
      if (context.isContextLost()) return false;
      if (!stages[progress.step].time || (!launch && cam.worldRect().x0>48*T)) return true;
      if (launch) {
        const u=launch.time;
        docked.position.set(cam.x/T-9+4.8*u,-cam.y/T-11+6*u+2.4*u*u,-11);
        docked.rotation.set(.22,-.76,1.31);
        docked.scale.setScalar(1.05);
      }
      if (wreck) {
        wreck.position.y = -1.71-Math.min(.9,t*.053) + Math.sin(t*.8)*.1;
        wreck.rotation.z = -.31 + Math.sin(t*.65)*.045;
        wreck.rotation.x = .29 + Math.sin(t*.72)*.13;
        alarm.color.setRGB(1,.19+.1*Math.sin(t*9),.018);
      }
      const w = view.w, h = view.h;
      const scale=Math.min(1,1280/w,800/h);
      const rw=Math.round(w*scale), rh=Math.round(h*scale);
      if (canvas.width !== rw || canvas.height !== rh) renderer.setSize(rw,rh,false);
      // Una unidad 3D por baldosa. El plano z=0 coincide con la cámara 2D.
      const rect = cam.worldRect();
      camera.aspect = w/h;
      camera.position.set((rect.x0+rect.x1)/(2*T), -(rect.y0+rect.y1)/(2*T),
        h/(2*T*cam.zoom*Math.tan(camera.fov*Math.PI/360)));
      camera.updateProjectionMatrix();
      renderer.render(scene,camera);
      ctx.save(); ctx.globalAlpha=.9;
      ctx.drawImage(canvas,0,0,w,h);
      ctx.restore();
      if (wreck) exhaust(ctx,w,h,t,launch);
      return true;
    },
    dispose() {
      stage.traverse(o => o.isInstancedMesh && o.dispose());
      ships.dispose();
      for (const resource of [cube, paint, beacon, alarm, renderer]) resource.dispose();
      renderer.forceContextLoss();
    },
  };
}
