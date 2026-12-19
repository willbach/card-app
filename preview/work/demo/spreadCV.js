;(()=>{
'use strict'
// All vision work stays in the WebView, with bounded preview inputs. Each
// synchronous scope frees every WASM allocation, including temporary contours.
async function library(){
 let timer
 try{
  return await Promise.race([window.loadOpenCV(),new Promise(r=>{timer=setTimeout(()=>r(null),2200)})])
 }catch{return null}finally{clearTimeout(timer)}
}
function scoped(fn){
 const objects=[]
 try{return fn(obj=>{objects.push(obj);return obj})}
 finally{for(const obj of objects.reverse())obj.delete()}
}
const xy=(x,y)=>({x,y}),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function transform(cv,own,from,to){
 const mat=q=>own(cv.matFromArray(4,1,cv.CV_32FC2,q.flatMap(({x,y})=>[x,y])))
 return own(cv.getPerspectiveTransform(mat(from),mat(to)))
}
const row=(x,y,m)=>(m[0]*x+m[1]*y+m[2])/(m[6]*x+m[7]*y+m[8])
function project(m,x,y){
 return xy(row(x,y,m),(m[3]*x+m[4]*y+m[5])/(m[6]*x+m[7]*y+m[8]))
}
function frame(cv,gray,own){
 const w=gray.cols,h=gray.rows,size=w*h
 const blur=own(new cv.Mat()),mask=own(new cv.Mat()),kernel=own(cv.Mat.ones(5,5,cv.CV_8U))
 cv.GaussianBlur(gray,blur,new cv.Size(5,5),1.2)
 let best=null,score=0
 function consider(points,area){
  const center=points.reduce((s,p)=>xy(s.x+p.x/4,s.y+p.y/4),xy(0,0))
  points.sort((a,b)=>Math.atan2(a.y-center.y,a.x-center.x)-Math.atan2(b.y-center.y,b.x-center.x))
  const value=p=>p.x+p.y
  const start=points.indexOf(points.reduce((a,b)=>value(a)<value(b)?a:b))
  const q=points.slice(start).concat(points.slice(0,start))
  if(!CropEngine.valid(q.map(p=>xy(p.x/(w-1),p.y/(h-1)))))return
  if(q.some(p=>p.x<2||p.y<2||p.x>w-3||p.y>h-3))return
  let support=0,weakest=1
  for(let i=0;i<4;i++){
   const a=q[i],b=q[(i+1)%4],len=dist(a,b)
   if(len<.2*Math.min(w,h)||len<.38*dist(q[(i+2)%4],q[(i+3)%4]))return
   const dx=(b.x-a.x)/len,dy=(b.y-a.y)/len
   let edge=0
   for(let j=1;j<=32;j++){
    const t=j/33,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t
    if(x<4||x>w-5||y<4||y>h-5)continue
    const sample=d=>blur.data[Math.round(y+dx*d)*w+Math.round(x-dy*d)]
    edge+=Math.min(1,Math.abs(sample(4)-sample(-4))/30)
   }
   weakest=Math.min(weakest,edge/32);support+=edge/128
  }
  if(weakest<.47||support<.58)return
  const quality=.58*area/size+.29*support+.13*weakest
  if(quality>score){best=q;score=quality}
 }
 function contours(){
  scoped(hold=>{
   const vector=hold(new cv.MatVector()),hierarchy=hold(new cv.Mat())
   cv.findContours(mask,vector,hierarchy,cv.RETR_LIST,cv.CHAIN_APPROX_SIMPLE)
   const hull=hold(new cv.Mat()),poly=hold(new cv.Mat())
   for(let i=0;i<vector.size();i++){
    const path=vector.get(i)
    try{
     if(path.rows<4)continue
     const bounds=cv.boundingRect(path)
     if(bounds.width*bounds.height<size*.14)continue
     cv.convexHull(path,hull)
     const area=cv.contourArea(hull)
     if(area<size*.14||area>size*.978)continue
     const length=cv.arcLength(hull,true)
     for(const epsilon of [.009,.019,.035,.055]){
      cv.approxPolyDP(hull,poly,length*epsilon,true)
      if(poly.rows<4)break
      if(poly.rows!==4)continue
      const data=poly.data32S
      consider([0,2,4,6].map(k=>xy(data[k],data[k+1])),area)
      break
     }
    }finally{path.delete()}
   }
  })
 }
 cv.threshold(blur,mask,0,255,cv.THRESH_BINARY|cv.THRESH_OTSU)
 contours()
 cv.Canny(blur,mask,24,70)
 cv.morphologyEx(mask,mask,cv.MORPH_CLOSE,kernel)
 contours()
 if(!best){
  cv.Canny(blur,mask,8,26)
  cv.morphologyEx(mask,mask,cv.MORPH_CLOSE,kernel)
  contours()
 }
 return best&&{points:best,score}
}
// Search the rectified paper rather than the photograph. A sustained step
// (fold shadow) or a two-sided ridge can qualify, but only with coherent
// contrast along the entire height. Text or an isolated short line cannot.
function crease(cv,gray,outer,own){
 const width=480,height=320
 const rect=[xy(0,0),xy(width-1,0),xy(width-1,height-1),xy(0,height-1)]
 const matrix=transform(cv,own,rect,outer)
 const plane=own(new cv.Mat())
 cv.warpPerspective(gray,plane,matrix,new cv.Size(width,height),cv.INTER_LINEAR|cv.WARP_INVERSE_MAP)
 const data=plane.data,rows=72,features=new Float32Array(rows*width)
 for(let r=0;r<rows;r++){
  const y=Math.round((.03+.94*r/(rows-1))*(height-1))
  for(let x=130;x<350;x++){
   const i=y*width+x
   const sample=k=>(data[i+k-width]+data[i+k]+data[i+k+width])/3
   const center=sample(0),a=sample(-4),b=sample(4),c=sample(-10),d=sample(10)
   const step=.5*(b-a)+.22*(d-c)
   const ridge=.7*((a+b)/2-center)+.3*((c+d)/2-center)
   features[r*width+x]=Math.abs(ridge)>Math.abs(step)?ridge:step
  }
 }
 let best=0,result
 for(let mid=168;mid<=312;mid++)for(let drift=-60;drift<=60;drift+=2){
  let sum=0,count=0,first=0,last=0
  for(let r=0;r<rows;r++){
   const x=Math.round(mid+drift*(r/(rows-1)-.5))
   const v=features[r*width+x],mag=Math.abs(v)
   if(mag>=3.7){count++;if(r<14)first++;if(r>=rows-14)last++}
   sum+=Math.max(-18,Math.min(18,v))
  }
  if(count<rows*.68||first<6||last<6)continue
  const score=Math.abs(sum)/rows*(1-Math.abs(mid-240)/220-Math.abs(drift)/230)
  if(score>best){
   best=score
   result=[project(matrix.data64F,mid-drift/.94/2,0),project(matrix.data64F,mid+drift/.94/2,height-1)]
  }
 }
 return best>=11.4?{points:result,score:best/18}:null
}
// A detected fold partitions the paper into two planar faces. Fit a straight
// line to each of their six exposed edges independently. Robust consensus
// tolerates soft shadows, rounded tips and text crossing an occasional ray.
// Intersections can then recover the physical tips instead of following the
// nearest thresholded contour pixel. Never move an established fold.
function refine(rgba,w,h,pages,top){
 const [a,b]=pages
 const original=top?[a[0],a[1],a[2],b[2],b[3],a[3]]:[a[0],a[1],b[1],b[2],a[2],a[3]]
 const ring=original.map(p=>xy(p.x*(w-1),p.y*(h-1)))
 const radius=Math.min(48,Math.round(Math.min(w,h)*.07))
 const light=i=>(rgba[4*i]*3+rgba[4*i+1]*6+rgba[4*i+2])*.1
 function sample(x,y){
  if(x<0||y<0||x>=w-1||y>=h-1)return NaN
  const i=Math.floor(x)+w*Math.floor(y),u=x-Math.floor(x),v=y-Math.floor(y)
  return (light(i)*(1-u)+light(i+1)*u)*(1-v)+(light(i+w)*(1-u)+light(i+w+1)*u)*v
 }
 function fit(p,q){
  const length=dist(p,q),dx=(q.x-p.x)/length,dy=(q.y-p.y)/length
  const samples=[],row=new Float32Array(2*radius+5)
  for(let j=0;j<42;j++){
   const t=(j+3)/47,x=p.x+t*(q.x-p.x),y=p.y+t*(q.y-p.y)
   for(let i=0;i<row.length;i++){
    const d=i-radius-2
    row[i]=sample(x-dy*d,y+dx*d)
   }
   const deltaAt=k=>Math.abs(row[k+2]+row[k+1]-row[k-2]-row[k-1])
   let best=0,offset,sign
   for(let i=2;i<row.length-2;i++){
    const delta=row[i+2]+row[i+1]-row[i-2]-row[i-1]
    // A printed border has two opposite gradients a few pixels apart.
    // Prefer a persistent step near the source perimeter to stronger ink.
    if(deltaAt(i-1)>Math.abs(delta)||deltaAt(i+1)>Math.abs(delta))continue
    const wide=(row[i+6]-row[i-6])*Math.sign(delta)
    const strength=Math.min(Math.abs(delta),100)
    const score=strength*(Number.isFinite(wide)&&wide<12 ? .26 : 1)/(1+3*Math.abs(i-radius-2)/radius)
    if(score>best){
     const u=row[i]-row[i-2],v=row[i+2]-row[i]
     if(!(u*v>=0))continue
     best=score;offset=i-radius-2+.5*(v-u)/(u+v);sign=Math.sign(delta)
    }
   }
   if(best>=27)samples.push({t,offset,sign})
  }
  if(samples.length<23)return
  let support=0,model
  for(let i=0;i<samples.length;i+=2)for(let j=i+1;j<samples.length;j+=2){
   const u=samples[i],v=samples[j]
   if(v.t-u.t<.32||u.sign!==v.sign)continue
   const slope=(v.offset-u.offset)/(v.t-u.t),intercept=u.offset-u.t*slope
   if(Math.abs(slope)>length*.15)continue
   const inliers=samples.filter(s=>s.sign===u.sign&&Math.abs(s.offset-s.t*slope-intercept)<2.1)
   if(inliers.length>support){support=inliers.length;model=inliers}
  }
  if(support<23||model[0].t>.3||model.at(-1).t<.7)return
  let x=0,y=0,xx=0,sum=0
  for(const s of model){x+=s.t;y+=s.offset;xx+=s.t*s.t;sum+=s.t*s.offset}
  const slope=(support*sum-x*y)/(support*xx-x*x),d=(y-x*slope)/support
  const start=xy(p.x-dy*d,p.y+dx*d)
  return {start,dx:q.x-p.x-dy*slope,dy:q.y-p.y+dx*slope}
 }
 const lines=ring.map((p,i)=>fit(p,ring[(i+1)%6]))
 const adjusted=ring.map((p,i)=>{
  if(i===(top?2:1)||i===(top?5:4))return p
  const u=lines[(i+5)%6],v=lines[i]
  if(!u||!v)return p
  const den=u.dx*v.dy-u.dy*v.dx
  if(Math.abs(den)<1)return p
  const t=((v.start.x-u.start.x)*v.dy-(v.start.y-u.start.y)*v.dx)/den
  const corner=xy(u.start.x+t*u.dx,u.start.y+t*u.dy)
  return dist(p,corner)<=radius?corner:p
 }).map((p,i)=>p===ring[i]?original[i]:xy(p.x/(w-1),p.y/(h-1)))
 const result=(top?[[0,1,2,5],[5,2,3,4]]:[[0,1,4,5],[1,2,3,4]]).map(ids=>ids.map(i=>adjusted[i]))
 return result.every(CropEngine.valid)?result:pages
}
// A bowed card is a six-sided silhouette, sometimes touching the frame.
// When the contour is unreliable, look for a light sheet on a dark surface
// and fit its left/right sides and each half's upper/lower edges separately.
function bowedFrame(cv,gray,own){
 const w=gray.cols,h=gray.rows,mask=own(new cv.Mat())
 cv.threshold(gray,mask,0,255,cv.THRESH_BINARY|cv.THRESH_OTSU)
 const raw=gray.data,data=mask.data
 let paper=0,background=0,count=0,total=0
 for(let y=0;y<h;y+=6)for(let x=0;x<w;x+=6){
  const i=y*w+x
  if(data[i]){paper+=raw[i];count++}else background+=raw[i]
  total++
 }
 if(count<.21*total||count>.88*total||paper/count-background/(total-count)<62)return null
 // Fit y=m*x+b (or x=m*y+b for an upright edge). Trim outliers such
 // as decorations, handwriting and objects lying beyond the page.
 function boundary(rows,reverse,from,to){
  const samples=[],span=rows?w:h,step=rows?1:w
  const run=Math.max(4,Math.round(span*.04))
  for(let n=0;n<42;n++){
   const x=Math.round(from+(to-from)*n/41),base=rows?w*x:x
   // Start inside the sheet. Don't join it to a bright object beyond
   // the first sustained gap or treat a short ink stroke as the edge.
   let light=0,dark=0,edge=null,inside=false
   for(let j=Math.floor(span*.5);j>=0;j--){
    const y=reverse?span-1-j:j
    if(data[base+y*step]){
     if(++light>=run)inside=true
     edge=y+(reverse ? .5 : -.5);dark=0
    }else{
     light=0
     if(++dark>=span*.024&&inside)break
    }
   }
   if(inside&&edge!==null)samples.push([x,edge])
  }
  let best=[]
  for(let i=0;i<samples.length;i+=2)for(let j=i+1;j<samples.length;j+=2){
   const [x,y]=samples[i],[u,v]=samples[j]
   if(u-x<(to-from)*.32||Math.abs(v-y)>.45*(u-x))continue
   const m=(v-y)/(u-x)
   const fit=samples.filter(([a,b])=>Math.abs(b-y-m*(a-x))<span*.013)
   if(fit.length>best.length)best=fit
  }
  if(best.length<25)return null
  let x=0,y=0,xx=0,sum=0
  for(const [a,b] of best){x+=a;y+=b;xx+=a*a;sum+=a*b}
  const n=best.length,m=(n*sum-x*y)/(n*xx-x*x)
  return {m,b:(y-m*x)/n}
 }
 const at=(line,x)=>line.m*x+line.b
 const l=boundary(true,false,.25*h,.75*h),r=boundary(true,true,.25*h,.75*h)
 if(!l||!r)return null
 const left=at(l,h/2),right=at(r,h/2),span=right-left
 if(left<.01*w||right>.99*w||span<.42*w)return null
 const edges=[false,true].map(reverse=>[
  boundary(false,reverse,left+.1*span,left+.44*span),
  boundary(false,reverse,left+.56*span,left+.90*span)
 ])
 if(edges.flat().some(edge=>!edge))return null
 const [[tl,tr],[bl,br]]=edges
 const clip=(v,max)=>Math.max(0,Math.min(max-1,v))
 function cross(side,edge){
  const x=(side.b+side.m*edge.b)/(1-side.m*edge.m)
  return xy(clip(x,w),clip(at(edge,x),h))
 }
 const points=[cross(l,tl),cross(r,tr),cross(r,br),cross(l,bl)]
 if(!CropEngine.valid(points.map(p=>xy(p.x/(w-1),p.y/(h-1)))))return null
 const [a,b,c,d]=points,aspect=(dist(a,b)+dist(c,d))/(dist(a,d)+dist(b,c))
 if(aspect<.91||aspect>2.65)return null
 function joint(pair,x){
  const y0=at(pair[0],x),y1=at(pair[1],x)
  return xy(x,clip((y0+y1)/2,h))
 }
 const center=(left+right)/2
 if(edges.some(([a,b])=>Math.abs(at(a,center)-at(b,center))>.15*h))return null
 const middle=[joint(edges[0],center),joint(edges[1],center)]
 if(middle[1].y-middle[0].y<.38*h)return null
 return {points,middle,align:fold=>edges.map((pair,i)=>joint(pair,fold[i].x))}
}
async function analyze(rgba,w,h,top,single,hints){
 if(Math.min(w,h)<50||w*h>1600000||rgba.length!==w*h*4)return null
 const cv=await library()
 if(!cv)return null
 return scoped(own=>{
  const input=own(cv.matFromImageData({data:rgba,width:w,height:h})),gray=own(new cv.Mat())
  cv.cvtColor(input,gray,cv.COLOR_RGBA2GRAY)
  if(top)cv.transpose(gray,gray)
  const outer=frame(cv,gray,own)
  const normalize=q=>top?[0,3,2,1].map(i=>xy(q[i].y/(w-1),q[i].x/(h-1))):q.map(p=>xy(p.x/(w-1),p.y/(h-1)))
  const trusted=outer&&outer.score>=.54
  if(single)return trusted?{points:normalize(outer.points),score:outer.score,method:'opencv'}:null
  let fold=trusted?crease(cv,gray,outer.points,own):null
  if(!fold){
   const bow=bowedFrame(cv,gray,own)
   if(bow){
    const [a,b,c,d]=bow.points
    fold=crease(cv,gray,bow.points,own)
    const [p,q]=fold?bow.align(fold.points):bow.middle
    const pages=[normalize([a,p,q,d]),normalize([p,b,c,q])]
    if(pages.every(CropEngine.valid)){
     const refined=refine(rgba,w,h,pages,top)
     if(hints)hints.outline=refined
     if(fold)return {pages:refined,score:fold.score,method:'opencv'}
     return null
    }
    fold=null
   }
  }
  if(!trusted)return null
  const [a,b,c,d]=outer.points
  if(!fold){
   // A good silhouette is still useful if the crease is washed out. Give
   // manual adjustment a centered movable line, never an automatic split.
   const ratio=(dist(a,b)+dist(c,d))/(dist(a,d)+dist(b,c))
   if(hints&&outer.score>=.61&&ratio>=.9&&ratio<=2.8){
    const mid=(a,b)=>xy((a.x+b.x)/2,(a.y+b.y)/2)
    const p=mid(a,b),q=mid(c,d)
    const outline=[normalize([a,p,q,d]),normalize([p,b,c,q])]
    if(outline.every(CropEngine.valid))hints.outline=refine(rgba,w,h,outline,top)
   }
   return null
  }
  const [p,q]=fold.points
  const pages=[normalize([a,p,q,d]),normalize([p,b,c,q])]
  if(hints)hints.base=pages
  return pages.every(CropEngine.valid)?{pages:refine(rgba,w,h,pages,top),score:fold.score,method:'opencv'}:null
 })
}
// One bounded source upload per photo. Rectify and encode each page in
// sequence so the second destination never needs to live beside the first.
async function createWarp(rgba,w,h){
 const cv=await library()
 if(!cv||w*h>8400000)return null
 const source=cv.matFromImageData({data:rgba,width:w,height:h})
 return {
  close:()=>source.delete(),
  page(points,maxEdge=3200){
   if(!CropEngine.valid(points))throw new RangeError('Invalid crop')
   return scoped(own=>{
    const corners=points.map(p=>xy(p.x*(w-1),p.y*(h-1)))
    const [a,b,c,d]=corners
    const sx=(dist(a,b)+dist(c,d))*.5+1,sy=(dist(a,d)+dist(b,c))*.5+1
    const scale=Math.min(1,maxEdge/Math.max(sx,sy))
    const width=Math.max(2,Math.round(sx*scale)),height=Math.max(2,Math.round(sy*scale))
    const destination=[xy(0,0),xy(width-1,0),xy(width-1,height-1),xy(0,height-1)]
    const matrix=transform(cv,own,corners,destination),out=own(new cv.Mat())
    cv.warpPerspective(source,out,matrix,new cv.Size(width,height),cv.INTER_LINEAR,cv.BORDER_REPLICATE)
    return {data:new Uint8ClampedArray(out.data),width,height}
   })
  }
 }
}
window.SpreadCV={
 createWarp,refine,
 detect:(rgba,w,h,top=false,hints)=>analyze(rgba,w,h,top,false,hints),
 single:(rgba,w,h)=>analyze(rgba,w,h,false,true)
}
})()
