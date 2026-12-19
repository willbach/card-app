const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
let b=await chromium.launch({channel:'chrome'})
try{
for(const width of [320,390]){
 const p=await b.newPage({viewport:{width,height:width===320?640:844},hasTouch:true,isMobile:true})
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B'})))
 await p.goto('http://127.0.0.1:8734/')
 await p.evaluate(()=>{
 const art=(w,h)=>{const a=document.createElement('canvas'),g=a.getContext('2d');a.width=w;a.height=h;g.fillStyle='#704535';g.fillRect(0,0,w,h);g.fillStyle='#e7ada7';g.fillRect(6,6,w-12,h-12);g.fillStyle='#ffeebc';g.beginPath();g.arc(w/2,h/2,Math.min(w,h)*.35,0,Math.PI*2);g.fill();return a.toDataURL()}
 const faces=[art(320,320),art(640,320),art(340,580),art(320,720),art(400,200),art(410,410)]
 faces.forEach((src,i)=>addCard({title:'Art '+i,sender:'Ada',format:'folded',images:[src,...faces.slice(0,3)]}))
 route('cards')
 })
 const check=async(sel)=>{await p.waitForSelector(sel);await p.waitForTimeout(100);const sizes=await p.locator(sel).evaluateAll(els=>els.map(e=>[e.width,e.height,e.naturalWidth,e.naturalHeight]));console.log(width,sel,sizes);for(const [w,h,n,m] of sizes){assert(w*h>0);assert(Math.abs(w/h-n/m)<0.05)}}
 await check('.tile img')
 await p.locator('.tile img').first().evaluate(img=>img.src=document.querySelectorAll('.tile img')[1].src)
 await check('.tile img')
 await p.screenshot({path:'ratio40-'+width+'.png'})
 await p.evaluate(()=>route('people','Ada'))
 await check('.openPair img')
}
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
