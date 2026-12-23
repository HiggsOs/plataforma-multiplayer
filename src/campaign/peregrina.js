import * as THREE from '../../node_modules/three/build/three.module.js';

// Cuadernas transversales [x, altura del eje, semialtura, semiancho].
// El bisel entre cubierta y costado rompe el reflejo a lo largo de la nave.
function shell(frames) {
  const section = [[1,-.54],[1,.54],[.48,1],[-.54,1],[-1,.5],[-1,-.5],[-.54,-1],[.48,-1]];
  const positions = [], triangles = [];
  for (const [x,y,h,w] of frames) {
    for (const [dy,dz] of section) positions.push(x, y+dy*h, dz*w);
  }
  const n = section.length, end = (frames.length-1)*n;
  for (let i=0;i<end;i++) {
    const j = i%n===n-1 ? i-n+1 : i+1;
    triangles.push(i,j,i+n, j,j+n,i+n);
  }
  for (let i=1;i<n-1;i++) triangles.push(0,i+1,i, end,end+i,end+i+1);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setIndex(triangles);
  const flat = geometry.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

export function shipParts() {
  const hull = shell([[-3.8,0,.66,.95],[-2.6,0,1.02,1.52],[.8,0,.87,1.47],
    [2.25,-.04,.78,1.23],[4.25,-.26,.48,.84],[4.95,-.23,.27,.48]]);
  const bridge = shell([[-.9,.8,.56,1.12],[.52,.76,.6,1.13],[2.4,.46,.38,.84],[3.3,.21,.15,.55]]);
  const engine = shell([[-4.1,0,.56,.56],[-3.35,.01,.77,.73],[-.9,.03,.66,.71],[.38,.08,.34,.57]]);
  const panel = shell([[-.49,0,.82,1.56],[.4,0,.82,1.56],[.49,-.04,.7,1.48]]);
  const nozzle = new THREE.CylinderGeometry(.48,.62,.7,12);
  const rim = new THREE.TorusGeometry(.51,.06,6,32);
  const glass = 0x091727, steel = 0x324151, rubber = 0x121925;
  const axial = -Math.PI/2;

  function build(part, broken) {
    const ceramic = broken ? 0x796c64 : 0xbac3c4;
    const signal = broken ? 0xe45921 : 0xbf512a;
    part(0,0,0,1,1,1,steel,0,hull);
    part(0,.07,0,1.01,.61,1.04,ceramic,0,hull);
    part(0,0,0,1,1,1,glass,0,bridge);
    part(-.14,.34,0,.91,.84,1.04,ceramic,0,bridge);
    part(3.68,-.38,0,2.12,.16,1.72,rubber,-.11);
    part(-1.16,1.17,0,1.48,.34,1.05,steel);
    part(-1.61,1.65,.12,.06,1.01,.04,ceramic);
    part(-1.61,2.18,.12,.09,.08,.08,null);
    for (let i=0;i<4;i++) {
      const x = -2.65+i*1.05;
      if (broken && i===1) continue;
      part(x,.08,0,1,1,1,i===0 ? signal : ceramic,-.047,panel);
      part(x,.94,0,.83,.09,1.37,steel,-.047);
      for (let k=-2;k<=2;k++) part(x+k*.15,.99,0,.09,.08,1.12,rubber);
    }
    for (const side of [-1,1]) {
      part(-1.64,-.24,side*2.06,3.3,.31,2.34,steel,0,undefined,side*.47);
      part(-2.9,.99,side*1.22,.86,2.2,.17,signal,.56);
      part(-2.68,1.18,side*1.24,.13,2.16,.2,ceramic,.56);
      part(1.6,-.11,side*1.34,2.5,.32,.3,signal,-.04,undefined,side*.19);
      part(1.56,.12,side*1.31,2.5,.12,.24,glass,-.04,undefined,side*.19);
      for (let k=0;k<6;k++) {
        part(.66+k*.31,.12,side*(1.52-k*.06),.16,.06,.09,null,-.05);
      }
      // Motores laterales sobre pilones, con la tobera hueca orientada a popa.
      const z = side*2.48;
      part(0,.02,z,1,1,1,ceramic,0,engine);
      part(0,-.12,z,1.01,.52,1.04,steel,0,engine);
      part(-2.96,0,z,.34,1.62,1.51,signal);
      for (let i=0;i<5;i++) part(-2.45+i*.24,.58,z,.12,.32,1.03,rubber,-.24);
      part(-4.3,.02,z,1,1,1,rubber,axial,nozzle);
      part(-4.67,.02,z,1,1,1,null,0,rim,Math.PI/2);
      part(-4.69,.02,z,.56,.56,.56,null,0,rim,Math.PI/2);
      part(-1.28,.02,z+side*.73,1.45,.085,.05,null);
      part(-1.3,.4,z+side*.59,1.6,.09,.07,signal);
      part(-.44,-1,side*.91,2.2,.18,.31,rubber);
    }
    if (broken) {
      for (let i=0;i<14;i++) {
        part(-5-i*.27,.57*Math.sin(i*5),Math.cos(i)*1.9,.19,.09,.16,i%4 ? steel : null,i);
      }
    }
  }
  return { build, dispose() {
    for (const geometry of [hull,bridge,engine,panel,nozzle,rim]) geometry.dispose();
  } };
}
