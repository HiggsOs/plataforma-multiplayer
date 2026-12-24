// Piezas de tinta y luz comunes al puerto y a las máquinas. Los trazados
// constantes se preparan una sola vez, los cables y articulaciones se calculan.
export const ink = '#071722', steel = '#294451', brass = '#b97845', glowBlue = '#83ffed';
const paths = new Map();
export function shape(c,d,fill,stroke=ink,width=1.25) {
  if (!paths.has(d)) paths.set(d,new Path2D(d));
  const p = paths.get(d);
  if (fill) { c.fillStyle=fill; c.fill(p); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(p); }
}
export function line(c,color,width,...points) {
  c.strokeStyle=color;
  c.lineWidth=width;
  c.beginPath();
  c.moveTo(points[0],points[1]);
  for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  c.stroke();
}
// Trazos deterministas. La descarga cambia de dibujo sin alterar la física.
export function arc(c,length,t,amplitude) {
  const n=Math.ceil(length/13), points=[0,0];
  for (let i=1;i<n;i++) {
    const h=amplitude*(.53+.47*Math.sin(i*17+Math.floor(t*27)*4));
    points.push(length*i/n,i%2 ? h : -h);
  }
  points.push(length,0);
  line(c,'#ff542b5e',10,...points);
  line(c,'#ff8153',4,...points);
  line(c,'#fff8d6',1.8,...points);
}
export function disc(c,x,y,r,color,stroke,width=1) {
  c.beginPath(); c.arc(x,y,r,0,Math.PI*2);
  if (color) { c.fillStyle=color; c.fill(); }
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
export function ring(c,x,y,rx,ry,color,width=1,tilt=0,a=0,b=Math.PI*2) {
  c.beginPath(); c.ellipse(x,y,rx,ry,tilt,a,b);
  c.strokeStyle=color; c.lineWidth=width; c.stroke();
}
export function box(c,x,y,w,h,color,r=0,stroke,width=1) {
  c.fillStyle=color;
  if (!r && !stroke) { c.fillRect(x,y,w,h); return; }
  c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  if (stroke) { c.strokeStyle=stroke; c.lineWidth=width; c.stroke(); }
}
export function glow(c,x,y,r,color,alpha=.5) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(1,color+'00');
  const old=c.globalAlpha;
  c.globalAlpha*=alpha;
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
  c.globalAlpha=old;
}
export function beam(c,x,y,w,h,color,alpha) {
  const g=c.createLinearGradient(x,y,x,y+h);
  g.addColorStop(0,color); g.addColorStop(1,color+'00');
  const old=c.globalAlpha;
  c.globalAlpha*=alpha;
  c.beginPath(); c.moveTo(x-4,y); c.lineTo(x+4,y); c.lineTo(x+w,y+h); c.lineTo(x-w,y+h);
  c.fillStyle=g; c.fill();
  c.globalAlpha=old;
}
export function cable(c,x,y,x2,y2,sag,color,width=1) {
  c.beginPath(); c.moveTo(x,y); c.quadraticCurveTo((x+x2)*.5,(y+y2)*.5+sag,x2,y2);
  c.lineWidth=width; c.strokeStyle=color; c.stroke();
}
export function place(c,x,y,angle=0,sx=1,sy=1) {
  c.save(); c.translate(x,y); if (angle) c.rotate(angle); c.scale(sx,sy);
}
export const mix = (a,b,k) => a+(b-a)*k;
export const ease = x => x*x*(3-2*x);
