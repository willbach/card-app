import engine,{type Point,type FoldHint,type DetectionInfo} from './cropEngine.js';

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

// An outline follows the artwork, independently of the four perspective anchors.
export function rotateOutline(points:Point[],turns:number) {
  return points.map(({x,y})=>{
    for(let n=0;n<turns%4;n++) [x,y]=[1-y,x];
    return {x,y};
  });
}

export function nearestEdge(points:Point[],tap:Point) {
  let edge=0,best=Infinity;
  points.forEach((a,i)=>{
    const b=points[(i+1)%points.length],dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((tap.x-a.x)*dx+(tap.y-a.y)*dy)/(dx*dx+dy*dy));
    const distance=Math.hypot(tap.x-a.x-t*dx,tap.y-a.y-t*dy);
    if(distance<best){best=distance;edge=i;}
  });
  return edge;
}

const side=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
export function validOutline(points:Point[]) {
  const count=points.length;
  if(count<3)return false;
  let area=0;
  for(let i=0;i<count;i++){
    const a=points[i],b=points[(i+1)%count],next=points[(i+2)%count];
    if(!(a.x>=0&&a.x<=1&&a.y>=0&&a.y<=1)||Math.hypot(a.x-b.x,a.y-b.y)<.001)return false;
    area+=a.x*b.y-b.x*a.y;
    // Allow a new point on a straight edge, but never double back over it.
    if(Math.abs(side(a,b,next))<1e-10&&(a.x-b.x)*(next.x-b.x)+(a.y-b.y)*(next.y-b.y)>0)return false;
    for(let j=i+2;j<count;j++){
      if(!i&&j===count-1)continue;
      const c=points[j],d=points[(j+1)%count];
      if(Math.max(a.x,b.x)<Math.min(c.x,d.x)||Math.max(c.x,d.x)<Math.min(a.x,b.x)||
        Math.max(a.y,b.y)<Math.min(c.y,d.y)||Math.max(c.y,d.y)<Math.min(a.y,b.y))continue;
      if(side(a,b,c)*side(a,b,d)<=0&&side(c,d,a)*side(c,d,b)<=0)return false;
    }
  }
  return area>=.002;
}

// Store the guide in normalized, upright preview coordinates. Existing drafts
// already contain both ends. Never infer one from the other or average them.
export type Guide={frame:Point[];ends:Point[]};
export function centered(top:boolean):Guide{
  return {frame:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],
    ends:top?[{x:0,y:.5},{x:1,y:.5}]:[{x:.5,y:0},{x:.5,y:1}]};
}
export function splitCorners({frame:[a,b,c,d],ends:[p,q]}:Guide,top:boolean){
  return top?[[a,b,q,p],[p,q,c,d]]:[[a,p,q,d],[p,b,c,q]];
}
export function fromPages([a,b]:Point[][],top:boolean):Guide{
  return top?{frame:[a[0],a[1],b[2],b[3]],ends:[a[3],a[2]]}
    :{frame:[a[0],b[1],b[2],a[3]],ends:[a[1],a[2]]};
}

// Keep the corners in clockwise order starting at the new upper left.
export function turn(points:Point[],count:number) {
  let result=points;
  for(let n=0;n<count%4;n++) {
    result=result.map(({x,y})=>({x:1-y,y:x}));
    result.unshift(result.pop()!);
  }
  return result;
}

// Rotate the same two page polygons the user saw back onto the original
// pixels. Each page is then rectified independently with its own homography.
export function sourcePages(guide:Guide,top:boolean,turns:number){
  return splitCorners(guide,top).map(edges=>turn(edges,4-turns));
}

export function moveCrease(start:Guide,top:boolean,index:number,dx:number,dy:number,width:number,height:number):Guide {
  if(!(width>0&&height>0&&Number.isFinite(dx)&&Number.isFinite(dy)))return start;
  const {ends,frame}=start;
  const target=index===2?translate(ends,dx/width,dy/height):ends.map((p,i)=>
    i===index?{x:clamp(p.x+dx/width),y:clamp(p.y+dy/height)}:p);
  const usable=(next:Guide)=>splitCorners(next,top).every(page=>engine.valid(page)&&
    page.every((p,i)=>side(p,page[(i+1)%4],page[(i+2)%4])>=.001));
  const next={frame,ends:target};
  if(usable(next))return next;

  // A large drag can fold one page back on itself. Stop just before the
  // boundary instead of jumping to the centre or moving the other handle.
  let lo=0,hi=1,best=start;
  for(let n=0;n<14;n++){
    const t=(lo+hi)/2;
    const candidate={frame,ends:ends.map((p,i)=>target[i]===p?p:{
      x:p.x+(target[i].x-p.x)*t,y:p.y+(target[i].y-p.y)*t,
    })};
    if(usable(candidate)){lo=t;best=candidate;}else hi=t;
  }
  return best;
}

// Only when the outer crop changes, fit edge-aligned ends to its new edges.
// A manually shortened or extended end stays anchored to the original photo.
export function fitCrease(frame:Point[],ends:Point[]|undefined,top:boolean,previous?:Point[]) {
  const edges=top?[[0,3],[1,2]]:[[0,1],[3,2]];
  const fitted=edges.map(([a,b],i)=>{
    const start=frame[a], point=ends?.[i];
    const dx=frame[b].x-start.x,dy=frame[b].y-start.y;
    const fraction=point ? ((point.x-start.x)*dx+(point.y-start.y)*dy)/(dx*dx+dy*dy||1) : .5;
    const t=clamp(fraction,.05,.95);
    return {x:start.x+t*dx,y:start.y+t*dy};
  });
  if(previous&&ends){
    const next={frame,ends:edges.map(([a,b],i)=>
      Math.abs(side(previous[a],previous[b],ends[i]))>1e-6?ends[i]:fitted[i])};
    if(splitCorners(next,top).every(engine.valid))return next;
  }
  return {frame,ends:fitted};
}

// Prefer the captured direction. A sideways fold must pass both page checks.
export function detectSpread(image:{data:Uint8ClampedArray;width:number;height:number},turns:number,top:boolean,autoRotate=true){
  for(const angle of autoRotate?[turns,(turns+1)%4]:[turns]){
    const view=orient(image.data,image.width,image.height,angle);
    const page=(side:FoldHint)=>{
      const info:DetectionInfo={};
      const corners=engine.detect(view.data,view.width,view.height,side,info);
      return info.crease&&corners&&engine.valid(corners)?corners:undefined;
    };
    const first=page(top?'top':'left');
    if(!first)continue;
    const second=page(top?'bottom':'right');
    if(!second)continue;
    const pair=sharedFold(first,second,top);
    if(pair&&pair.every(engine.valid))return {pair,turns:angle};
  }
}
