import type {Point} from './cropEngine';

export function insideHint(label:string) {
  switch(label) {
    case 'Inside left': return 'left';
    case 'Inside right': return 'right';
    case 'Inside top': return 'top';
    case 'Inside bottom': return 'bottom';
  }
}

// Detect in the orientation shown to the user. Only rotate the small analysis
// buffer. Applying the crop still samples the original full-size photo.
export function orient(data:Uint8ClampedArray,width:number,height:number,turns:number) {
  if(!turns)return {data,width,height};
  const source=new Uint32Array(data.buffer,data.byteOffset,width*height);
  const out=new Uint32Array(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
    const index=y*width+x;
    const dest=turns===1 ? x*height+(height-1-y)
      : turns===2 ? source.length-1-index : (width-1-x)*height+y;
    out[dest]=source[index];
  }
  return {data:new Uint8ClampedArray(out.buffer),width:turns%2?height:width,height:turns%2?width:height};
}

export const contains=(points:Point[],x:number,y:number)=>points.every((p,i)=>{
  const q=points[(i+1)%4];
  return (q.x-p.x)*(y-p.y)>=(q.y-p.y)*(x-p.x);
});
const clamp=(x:number,min=0,max=1)=>Math.max(min,Math.min(x,max));

export function translate(points:Point[],dx:number,dy:number) {
  const x=points.map(p=>p.x), y=points.map(p=>p.y);
  const mx=clamp(dx,-Math.min(...x),1-Math.max(...x));
  const my=clamp(dy,-Math.min(...y),1-Math.max(...y));
  return points.map(p=>({x:clamp(p.x+mx),y:clamp(p.y+my)}));
}

// Project the drag onto the diagonal in actual display pixels. Use the same
// scale for every vertex, bounded by the first edge any vertex would hit.
export function resize(points:Point[],i:number,x:number,y:number,width:number,height:number,locked:boolean) {
  if(!locked)return points.map((p,j)=>i===j?{x:clamp(x/width),y:clamp(y/height)}:p);
  const anchor=points[(i+2)%4];
  const dx=(points[i].x-anchor.x)*width,dy=(points[i].y-anchor.y)*height;
  const length=dx*dx+dy*dy;
  if(!length)return points;
  const scale=((x-anchor.x*width)*dx+(y-anchor.y*height)*dy)/length;
  const bound=(a:number,b:number)=>b===a?Infinity:b>a?(1-a)/(b-a):a/(a-b);
  const max=Math.min(...points.flatMap(p=>[bound(anchor.x,p.x),bound(anchor.y,p.y)]));
  const k=clamp(scale,Math.min(1,64/Math.sqrt(length)),max);
  return points.map(p=>({
    x:clamp(anchor.x+k*(p.x-anchor.x)),
    y:clamp(anchor.y+k*(p.y-anchor.y)),
  }));
}

// Compare both independent detections. In this coordinate order the fold
// joins A[1] to A[2], and B[0] to B[3], even for a vertical card.
export function sharedFold(first:Point[],second:Point[],top:boolean) {
  const order=top?[1,2,3,0]:[0,1,2,3];
  const a=order.map(i=>({...first[i]})),b=order.map(i=>({...second[i]}));
  const dist=(u:Point,v:Point)=>Math.hypot(u.x-v.x,u.y-v.y);
  for(const [outer,inner] of [[0,1],[3,2]]) {
    const start=a[outer],end=b[inner];
    const length=dist(start,end);
    if(length<.1||dist(a[inner],b[outer])>length*.035)return;
    const seam={x:(a[inner].x+b[outer].x)/2,y:(a[inner].y+b[outer].y)/2};
    const t=((seam.x-start.x)*(end.x-start.x)+(seam.y-start.y)*(end.y-start.y))/(length*length);
    if(t<.28||t>.72||dist(seam,start)+dist(seam,end)>length*1.04)return;
    a[inner]=seam;b[outer]=seam;
  }
  const whole=[a[0],b[1],b[2],a[3]];
  if(!whole.every((p,i)=>{
    const q=whole[(i+1)%4],r=whole[(i+2)%4];
    return (q.x-p.x)*(r.y-q.y)-(q.y-p.y)*(r.x-q.x)>1e-5;
  }))return;
  return [a,b].map(page=>page.map((_,i)=>page[order.indexOf(i)]));
}
