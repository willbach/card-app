;(()=>{
const css=`
.fkCrop{height:100%;min-height:320px;display:flex;flex-direction:column;text-align:center;padding:max(8px,env(safe-area-inset-top)) 0 max(14px,env(safe-area-inset-bottom));gap:clamp(5px,1.3dvh,14px);font:500 clamp(15px,4.2vw,18px)/1.28 Body,sans-serif}
.fkCrop h2{font:600 1.94em/1.1 Keepsake,serif;letter-spacing:-.03em}
.fkCrop .faceName{display:block;color:var(--accent-deep);text-transform:uppercase;letter-spacing:.13em;font-size:.74em;font-weight:650;margin-bottom:.6em}
.fkCrop .cropDesk{display:grid;place-items:center;position:relative;min-height:0;flex:1;background:#342821;border-block:1px solid #513c33;touch-action:none}
.fkCrop .cropFrame{position:absolute;box-shadow:0 6px 26px #10070366}
.fkCrop canvas,.fkCrop .cropFrame svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.fkCrop .corner{position:absolute;transform:translate(-50%,-50%);cursor:grab;width:48px;height:48px;touch-action:none;border-radius:50%}
.fkCrop .corner:before{content:'';border-radius:50%;width:17px;height:17px;background:var(--accent);border:3px solid white;box-shadow:0 1px 5px #1d1008ba}
.fkCrop .corner:active:before{background:var(--accent-deep);transform:scale(1.25)}
.fkCrop .tools,.fkCrop .commit{display:flex;justify-content:center;align-items:center;margin-inline:5%;gap:.6em}
.fkCrop .tools button{font-size:.92em;color:var(--accent);gap:.45em;flex:1}
.fkCrop .tools button+button{border-left:1px solid #cabab0}
.fkCrop .commit button{border:1px solid #70554c70;border-radius:40px;flex:1;min-height:49px}
.fkCrop .commit button:last-child{flex:1.55;color:white;background:var(--accent);border:0}
.fkCrop button:disabled{opacity:.55}
.fkCrop .cropModes{display:flex;padding:3px;border-radius:32px;background:#efe8dc;margin:0 5%;font-size:.92em;gap:3px}
.fkCrop .cropModes button{flex:1;gap:.44em;border-radius:28px;letter-spacing:-.02em;color:#564a40}
.fkCrop .cropModes svg{width:1.28em;height:1.28em}
.fkCrop .cropModes [aria-pressed=true]{background:var(--accent);color:white;box-shadow:0 1px 3px #24170633}
.fkCrop .cropFrame path:last-child{pointer-events:all;cursor:move}
.fkCrop .status{min-height:2.56em;display:grid;align-items:center;font-size:.86em;color:#605246;padding-inline:12px}
@media(max-height:655px){.fkCrop{gap:5px;padding-block:5px}.fkCrop h2{font-size:1.66em}.fkCrop .faceName{margin-bottom:3px}.fkCrop .status{min-height:33px;display:grid;align-items:center}}
@media(max-height:520px){.fkCrop .faceName,.fkCrop .instruction{display:none}.fkCrop h2{font-size:1.45em}.fkCrop{padding-block:3px}.fkCrop .commit button{min-height:44px}}
`
const full=()=>[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]
const turnPoints=(p,count)=>{
 for(let i=0;i<count;i++){
  p=p.map(({x,y})=>({x:1-y,y:x}))
  p.unshift(p.pop())
 }
 return p.map(({x,y})=>({x,y}))
}
function raster(photo,turn,maxEdge){
 const w=photo.naturalWidth,h=photo.naturalHeight
 const ratio=Math.min(1,maxEdge/Math.max(w,h),Math.sqrt(8400000/(w*h)))
 const cw=Math.max(1,Math.round(w*ratio)),ch=Math.max(1,Math.round(h*ratio))
 const cv=document.createElement('canvas')
 cv.width=turn%2?ch:cw;cv.height=turn%2?cw:ch
 const ctx=cv.getContext('2d')
 ctx.translate(cv.width/2,cv.height/2);ctx.rotate(turn*Math.PI/2)
 ctx.drawImage(photo,-cw/2,-ch/2,cw,ch)
 return cv
}
function detect(cv,hint,details){
 const {width:w,height:h}=cv
 return CropEngine.detect(cv.getContext('2d').getImageData(0,0,w,h).data,w,h,hint,details)
}
// Some WebViews wait for the UI thread to be idle before encoding each PNG.
// Keep a single encoder for both pages. If workers aren't available use
// canvas.toBlob, with the original pixels still intact for the fallback.
function encoder(){
 let worker,url
 function close(){
  worker?.terminate()
  if(url)URL.revokeObjectURL(url)
  worker=url=null
 }
 if(window.Worker&&window.OffscreenCanvas&&window.createImageBitmap){
  try{
   const code=`onmessage=async({data:bitmap})=>{
    try{
     const dst=new OffscreenCanvas(bitmap.width,bitmap.height)
     dst.getContext('2d').drawImage(bitmap,0,0)
     bitmap.close()
     postMessage(await dst.convertToBlob({type:'image/png'}))
    }catch{postMessage(null)}
   }`
   url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
   worker=new Worker(url)
  }catch{close()}
 }
 async function encode(canvas){
  if(worker){
   let bitmap
   try{
    bitmap=await createImageBitmap(canvas)
    const result=await new Promise(resolve=>{
     const done=value=>{clearTimeout(timer);resolve(value)}
     const timer=setTimeout(()=>done(null),5000)
     worker.onerror=e=>{e.preventDefault();done(null)}
     worker.onmessage=e=>done(e.data)
     worker.postMessage(bitmap,[bitmap])
    })
    if(result)return result
   }catch{}finally{bitmap?.close()}
   close()
  }
  return new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
 }
 return {close,encode}
}
async function correctPages(photo,turn,pages){
 const cv=raster(photo,turn,3600),writer=encoder()
 let warp
 try{
  const {width:w,height:h}=cv
  const pixels=cv.getContext('2d').getImageData(0,0,w,h).data
  cv.width=cv.height=0
  try{warp=await window.SpreadCV?.createWarp(pixels,w,h)}catch{}
  const output=[]
  for(const points of pages){
   let out
   try{out=warp?.page(points)}catch{}
   if(!out)out=CropEngine.rectify(pixels,w,h,points,3200)
   cv.width=out.width;cv.height=out.height
   cv.getContext('2d').putImageData(new ImageData(out.data,out.width,out.height),0,0)
   out=null
   const blob=await writer.encode(cv)
   if(!blob)throw Error('Unable to prepare image')
   output.push({points,turn,blob})
   cv.width=cv.height=0
  }
  return output
 }finally{writer.close();warp?.close();cv.width=cv.height=0}
}
async function rectify(photo,turn,p){
 return (await correctPages(photo,turn,[p]))[0].blob
}
// Only a detected fold can separate an inside page automatically. An outer
// rectangle alone is just a suggestion for manual review.
window.detectInsidePage=async(photo,turn,hint)=>{
 const preview=raster(photo,turn,880),details={}
 let points
 try{points=detect(preview,hint,details)}finally{preview.width=preview.height=0}
 if(!points||!details.crease)return null
 return {points,turn,blob:await rectify(photo,turn,points)}
}
// Both detectors must agree on one crease. A single clipped page can work
// for single-side capture, but cannot provide two complete sides here.
function matchPages(first,second,topFold){
 if(!CropEngine.valid(first)||!CropEngine.valid(second))return false
 // For each end of the fold: outer edge A, fold A, fold B, outer edge B.
 const endpoints=topFold?[[0,3,0,3],[1,2,1,2]]:[[0,1,0,1],[3,2,3,2]]
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const axis=topFold?'y':'x'
 for(const [a,i,j,b] of endpoints){
  const left=first[a],right=second[b],p=first[i],q=second[j]
  const span=right[axis]-left[axis]
  if(span<.22||dist(p,q)>.035*span)return false
  const fold={x:(p.x+q.x)/2,y:(p.y+q.y)/2}
  const ratio=(fold[axis]-left[axis])/span
  if(ratio<.28||ratio>.72||dist(left,fold)+dist(fold,right)>1.02*dist(left,right))return false
  first[i]=fold;second[j]=fold
 }
 // The halves now share the exact same edge. Ordered convexity guarantees
 // that their interiors sit on opposite sides, without overlap.
 return CropEngine.valid(first)&&CropEngine.valid(second)
}
async function suggestPages(photo,turn,topFold,hints={}){
 const preview=raster(photo,turn,880)
 try{
  const w=preview.width,h=preview.height
  const rgba=preview.getContext('2d').getImageData(0,0,w,h).data
  let result
  try{result=await window.SpreadCV?.detect(rgba,w,h,topFold,hints)}catch{}
  if(result&&matchPages(...result.pages,topFold))return {pages:result.pages,method:'opencv'}
  if(hints.base&&matchPages(...hints.base,topFold))return {pages:hints.base,method:'opencv'}
  const pages=(topFold?['top','bottom']:['left','right']).map(side=>{
   const details={},points=CropEngine.detect(rgba,w,h,side,details)
   return details.crease?points:null
  })
  if(matchPages(...pages,topFold)){
   const refined=window.SpreadCV?.refine?.(rgba,w,h,pages,topFold)
   return {pages:refined&&matchPages(...refined,topFold)?refined:pages,method:'legacy'}
  }
  return null
 }finally{preview.width=preview.height=0}
}
window.detectInsidePair=async(photo,turn,topFold)=>{
 const result=await suggestPages(photo,turn,topFold)
 return result?correctPages(photo,turn,result.pages):null
}
// A single set of six vertices defines both pages. The crease is always
// shared, even when either end is moved to compensate for a bowed card.
const point=(x,y)=>({x,y})
function toPages([a,b,c,d,p,q],top){
 return top?[[a,b,q,p],[p,q,c,d]]:[[a,p,q,d],[p,b,c,q]]
}
function vertices([a,b],top){
 return top?[a[0],a[1],b[2],b[3],a[3],a[2]]:[a[0],b[1],b[2],a[3],a[1],a[2]]
}
function suggested(top){
 return toPages([...full(),...(top?[point(0,.5),point(1,.5)]:[point(.5,0),point(.5,1)])],top)
}
function usable(pages,top){
 if(!Array.isArray(pages)||pages.length!==2||!pages.every(CropEngine.valid))return false
 const [a,b,c,d,p,q]=vertices(pages,top)
 if(!CropEngine.valid([a,b,c,d]))return false
 const [axis,along]=top?['y','x']:['x','y']
 const ends=top?[[a,p,d],[b,q,c]]:[[a,p,b],[d,q,c]]
 // Leave enough width to crop both pages and prevent inversion.
 return q[along]-p[along]>.1&&Math.abs(q[axis]-p[axis])<.64*(q[along]-p[along])&&
  ends.every(([l,m,r])=>Math.min(m[axis]-l[axis],r[axis]-m[axis])>.045)
}
function mountFold(frame,photo,turn,top,state,changed){
 const canvas=raster(photo,turn,1450)
 const desk=frame.parentElement
 function size(){
  const scale=Math.min((desk.clientWidth-48)/canvas.width,(desk.clientHeight-48)/canvas.height)
  if(scale<=0)return
  frame.style.width=Math.round(canvas.width*scale)+'px'
  frame.style.height=Math.round(canvas.height*scale)+'px'
 }
 const observer=new ResizeObserver(size)
 observer.observe(desk)
 frame.dispose=()=>{observer.disconnect();canvas.width=canvas.height=0}
 size()
 frame.prepend(canvas)
 const [shade,outline,line,target]=frame.querySelectorAll('path')
 const handles=Array.from(frame.querySelectorAll('button'))
 let drag
 function paint(){
  const v=vertices(state.pages,top),[a,b,c,d,p,q]=v
  const xy=p=>p.x*1000+','+p.y*1000
  const border='M'+(top?[a,b,q,c,d,p]:[a,p,b,c,q,d]).map(xy).join('L')+'Z'
  shade.setAttribute('d','M0,0H1000V1000H0Z'+border)
  outline.setAttribute('d',border)
  line.setAttribute('d','M'+xy(p)+'L'+xy(q));target.setAttribute('d',line.getAttribute('d'))
  v.push(point((p.x+q.x)/2,(p.y+q.y)/2))
  handles.forEach((b,i)=>{
   b.style.left=(100*v[i].x)+'%'
   b.style.top=(100*v[i].y)+'%'
  })
 }
 function adjust(index,start,dx,dy){
  const next=start.slice(),axis=top?'y':'x',along=top?'x':'y'
  if(index===6){
   // Slide along the outside edges, keeping the endpoints on the paper.
   const ends=top?[[0,3],[1,2]]:[[0,1],[3,2]]
   ends.forEach(([i,j],k)=>{
    const a=start[i],b=start[j],p=start[k+4]
    const delta=top?dy:dx
    next[k+4]={[axis]:p[axis]+delta,[along]:p[along]+delta*(b[along]-a[along])/(b[axis]-a[axis])}
   })
  }else next[index]=point(start[index].x+dx,start[index].y+dy)
  const clamp=x=>Math.min(1,Math.max(0,x))
  const pages=toPages(next.map(({x,y})=>point(clamp(x),clamp(y))),top)
  if(!usable(pages,top))return
  state.pages=pages
  paint()
 }
 for(const [index,el] of [...handles,target].entries()){
  const i=Math.min(6,index)
  el.onpointerdown=e=>{
   if(drag||e.button!==0)return
   el.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:vertices(state.pages,top)}
  }
  el.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return
   adjust(i,drag.start,(e.clientX-drag.x)/frame.clientWidth,(e.clientY-drag.y)/frame.clientHeight)
  }
  el.onlostpointercapture=e=>{if(drag?.id===e.pointerId){drag=null;changed()}}
  el.onkeydown=e=>{
   const v={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key]
   if(!v)return
   e.preventDefault()
   const step=e.shiftKey?8:1
   adjust(i,vertices(state.pages,top),v[0]*step/frame.clientWidth,v[1]*step/frame.clientHeight)
   changed()
  }
 }
 paint()
}
window.FoldEditor={suggest:suggestPages,correct:correctPages,usable,suggested,mount:mountFold}
window.openCrop=({panel,name,hint,src,turn,previous,finish})=>{
 const box=document.createElement('section')
 box.className='fkCrop'
 box.innerHTML='<style>'+css+'</style><div><span class="faceName"></span><h2>Crop &amp; straighten</h2></div><div class="cropModes" role="group" aria-label="Crop adjustment"><button data-do="free" aria-pressed="true"><svg viewBox="0 0 24 24"><path d="M7 3H3v4m14-4h4v4M3 17v4h4m10 0h4v-4M7 7l10-1 1 11-12 1z"/></svg>Free corners</button><button data-do="lock" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>Locked ratio</button></div><p class="instruction">Drag a corner or move the selection.</p><div class="cropDesk"><div class="cropFrame" hidden><svg aria-hidden="true"><path fill="#130e0c" fill-opacity=".59" fill-rule="evenodd" stroke="none"/><path stroke="#522d28" stroke-width="4" stroke-opacity=".62"/><path stroke="#fff9ed" stroke-width="2"/></svg></div></div><p role="status" class="status">Finding the edges…</p><div class="tools"><button disabled data-do="detect"><svg viewBox="0 0 24 24"><path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6M7 6l11 2-2 10-10-2z"/></svg>Auto-detect</button><button disabled data-do="resetCrop"><svg viewBox="0 0 24 24"><path d="M4 4v6h6M4 10a8.6 8.6 0 1 1 1 7"/></svg>Reset</button></div><div class="commit"><button data-do="cancel">Cancel</button><button disabled data-do="applyCrop">Apply crop</button></div>'
 panel.replaceChildren(box);panel.scrollTop=0
 const q=s=>box.querySelector(s),frame=q('.cropFrame'),desk=q('.cropDesk'),status=q('.status'),photo=new Image()
 q('.faceName').textContent=name
 const paths=frame.querySelectorAll('path')
 let p=full(),preview,busy=false,closed=false,drag=null,locked=false
 const lock=q('[data-do=lock]'),free=q('[data-do=free]')
 function chooseMode(mode){
  if(drag||busy)return
  locked=mode;lock.setAttribute('aria-pressed',mode);free.setAttribute('aria-pressed',!mode)
  q('.instruction').textContent=mode?'Resize from a corner. Drag to move.':'Drag a corner or move the selection.'
 }
 lock.onclick=()=>chooseMode(true);free.onclick=()=>chooseMode(false)
 function bindDrag(el,i){
  el.onpointerdown=e=>{
   if(drag||busy||e.button!==0)return
   el.setPointerCapture(e.pointerId)
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,start:p}
  }
  el.onpointermove=e=>{
   if(drag?.id===e.pointerId)move(i,drag.start,e.clientX-drag.x,e.clientY-drag.y)
  }
  el.onlostpointercapture=()=>drag=null
 }
 bindDrag(paths[2],-1)
 const handles=['Top left','Top right','Bottom right','Bottom left'].map((label,i)=>{
  const button=document.createElement('button');button.className='corner'
  button.setAttribute('aria-label',label+' corner. Drag or use arrow keys.')
  frame.append(button)
  bindDrag(button,i)
  button.onkeydown=e=>{
   const vector={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
   if(!vector)return
   e.preventDefault()
   const step=e.shiftKey?10:1
   move(e.altKey?-1:i,p,step*vector[0],step*vector[1])
  }
  return button
 })
 function move(i,start,dx,dy){
  const w=frame.clientWidth,h=frame.clientHeight
  const limit=(v,min=0,max=1)=>Math.min(max,Math.max(min,v))
  let next
  if(i<0){
   const delta=(key,v)=>{
    const coords=start.map(pt=>pt[key])
    return limit(v,-Math.min(...coords),1-Math.max(...coords))
   }
   const xMove=delta('x',dx/w),yMove=delta('y',dy/h)
   next=start.map(({x,y})=>({x:limit(x+xMove),y:limit(y+yMove)}))
  }else if(locked){
   // Project the pointer onto the visible diagonal, then scale about its far end.
   const anchor=start[(i+2)%4],vx=(start[i].x-anchor.x)*w,vy=(start[i].y-anchor.y)*h
   const projected=1+(dx*vx+dy*vy)/(vx*vx+vy*vy)
   const bound=(pos,origin)=>pos===origin?Infinity:pos>origin?(1-origin)/(pos-origin):origin/(origin-pos)
   const maxScale=Math.min(...start.map(({x,y})=>Math.min(bound(x,anchor.x),bound(y,anchor.y))))
   const shortest=Math.min(...start.map(({x,y},j)=>Math.hypot((x-start[(j+1)%4].x)*w,(y-start[(j+1)%4].y)*h)))
   const scale=limit(projected,Math.min(1,44/shortest),maxScale)
   next=start.map(({x,y})=>({x:limit(anchor.x+scale*(x-anchor.x)),y:limit(anchor.y+scale*(y-anchor.y))}))
  }else{
   next=start.slice();next[i]={x:limit(start[i].x+dx/w),y:limit(start[i].y+dy/h)}
  }
  if(!CropEngine.valid(next))return
  p=next;status.textContent='The selected area will be straightened.';paint()
 }
 function paint(){
  if(!preview||closed)return
  const scale=Math.min((desk.clientWidth-52)/preview.width,(desk.clientHeight-52)/preview.height)
  const w=Math.round(scale*preview.width),h=Math.round(scale*preview.height)
  frame.style.width=w+'px';frame.style.height=h+'px'
  const outline='M'+p.map(({x,y},i)=>{
   handles[i].style.left=x*w+'px';handles[i].style.top=y*h+'px'
   return x*w+','+y*h
  }).join('L')+'Z'
  paths[0].setAttribute('d','M0 0H'+w+'V'+h+'H0Z'+outline)
  paths[1].setAttribute('d',outline);paths[2].setAttribute('d',outline)
 }
 const observer=new ResizeObserver(paint);observer.observe(desk)
 function dispose(){
  closed=true;observer.disconnect()
  if(preview)preview.width=preview.height=0
  photo.removeAttribute('src')
 }
 async function autoDetect(){
  let match=null
  const details={}
  if(!hint){
   disable(true)
   status.textContent='Finding the corners…'
   try{
    const w=preview.width,h=preview.height
    const pixels=preview.getContext('2d').getImageData(0,0,w,h).data
    match=(await window.SpreadCV?.single(pixels,w,h))?.points
   }catch{}
   if(closed)return
   disable(false)
  }
  if(!match)try{match=detect(preview,hint,details)}catch{}
  p=match||full()
  status.textContent=hint?(details.crease?'Crease found · Check the '+hint+' page.':'Check the '+hint+' page. Drag the corners to the fold if needed.'):match?'Edges found. Adjust the corners if needed.':'Drag the corners to mark the edges.'
  paint()
 }
 function disable(flag){
  busy=flag
  box.querySelectorAll('button').forEach(button=>button.disabled=flag)
 }
 q('[data-do=detect]').onclick=autoDetect
 q('[data-do=resetCrop]').onclick=()=>{p=full();status.textContent='Full photo selected. Apply to remove the crop.';paint()}
 q('[data-do=cancel]').onclick=()=>{dispose();finish()}
 box.onkeydown=e=>{if(e.key==='Escape'&&!busy)q('[data-do=cancel]').click()}
 q('[data-do=applyCrop]').onclick=async()=>{
  disable(true);status.textContent='Straightening…'
  await new Promise(resolve=>setTimeout(resolve,32))
  if(closed)return
  let blob
  try{
   if(full().some(({x,y},i)=>x!==p[i].x||y!==p[i].y))blob=await rectify(photo,turn,p)
  }catch{disable(false);status.textContent='Couldn’t straighten. Try adjusting the corners.';return}
  if(!closed){dispose();finish(blob?{points:p,turn,blob}:null)}
 }
 photo.src=src
 photo.decode().then(async()=>{
  if(closed)return
  preview=raster(photo,turn,880);frame.prepend(preview);frame.hidden=false
  if(previous){
   p=turnPoints(previous.points,(turn-previous.turn+4)%4);paint()
   status.textContent=previous.automatic?'Crease found · Check the '+hint+' page.':'Adjust your crop or reset to the full photo.'
  }else await autoDetect()
  disable(false)
 }).catch(()=>{status.textContent='Unable to open this photo. Try a retake.'})
 return dispose
}
})()
