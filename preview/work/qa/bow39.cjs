const {chromium}=require('playwright-core')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage()
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B'})))
 await p.goto(process.argv[2]||'http://127.0.0.1:8734/')
 const results=await p.evaluate(async()=>{
  const canvas=document.createElement('canvas'),w=canvas.width=880,h=canvas.height=495
  const ctx=canvas.getContext('2d')
  const rows=[]
  for(const clutter of [0,1,2])for(const contrast of [0,12,70])for(const tilt of [-20,0,30]){
   ctx.fillStyle='#322b28';ctx.fillRect(0,0,w,h)
   const a=[102,71+tilt],b=[703,32-tilt],c=[745,465],d=[76,438],p=[418,84],q=[426,421]
   function face(pts,level){
    ctx.fillStyle='rgb('+[level,level,level].join(',')+')'
    ctx.beginPath();for(const point of pts)ctx.lineTo(...point);ctx.fill()
   }
   face([a,p,q,d],229);face([p,b,c,q],229-contrast)
   if(clutter){
    ctx.fillStyle='#fff'
    ctx.fillRect(800,0,10*clutter,h)
    ctx.fillRect(648,0,20*clutter,97)
   }
   const buf=ctx.getImageData(0,0,w,h).data
   const hints={inspect:true}
   const result=await SpreadCV.detect(buf,w,h,false,hints)
   const pair=result?.pages||hints.outline
   const corners=pair?[pair[0][0],pair[1][1],pair[1][2],pair[0][3]]:null
   const error=corners?Math.round(Math.max(...corners.map(({x,y},i)=>Math.hypot(x*w-[a,b,c,d][i][0],y*h-[a,b,c,d][i][1])))):null
   rows.push({clutter,contrast,tilt,phase:hints.diagnostics?.bowPhase,fold:hints.diagnostics?.fold?.toFixed(1),kind:result?'auto':pair?'outline':'none',error})
  }
  return rows
 })
 console.table(results);if(results.some(r=>r.error===null||r.error>2||r.contrast===0&&r.kind==='auto'))throw Error('Failed synthetic bow test')
 }finally{await b.close()}
})()
