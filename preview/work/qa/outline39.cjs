const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
;(async()=>{
let b=await chromium.launch({channel:'chrome'})
try{
for(const [width,height,format] of [[390,844,'folded'],[320,568,'top']]){
 const p=await b.newPage({viewport:{width,height},hasTouch:true,deviceScaleFactor:1,isMobile:true,reducedMotion:'reduce'})
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B'})))
 const errors=[]
 p.on('pageerror',e=>{errors.push(e);console.error(e)})
 p.setDefaultTimeout(15000)
 const tap=s=>p.locator(s).first().tap()
 const shot=async n=>{await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(100);await p.screenshot({path:'fold38-'+width+'-'+n+'.png'});const layout=await p.locator('#panel').evaluate(e=>[e.scrollWidth,e.clientWidth,e.scrollHeight,e.clientHeight]);console.log(width,n,layout);assert(layout[0]<=layout[1]+1)}
 const act=async n=>{await tap('[data-do='+n+']');await p.waitForTimeout(140);console.log(n,await p.locator('body').innerText().then(x=>x.replaceAll('\n',' ').slice(0,55)))}
 const pick=async image=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),act('file')]);await f.setFiles(image)}
 const take=async image=>{await pick(image);await act('use')}
 const cdp=await p.context().newCDPSession(p)
 const points=()=>p.locator('.foldFrame button').evaluateAll(bs=>bs.map(b=>[parseFloat(b.style.left),parseFloat(b.style.top)]))
 const drag=async(i,dx,dy)=>{
  let old=await points()
  const b=await p.locator('.foldFrame button').nth(i).boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
  for(const [type,touchPoints] of [['touchStart',[{x,y}]],['touchMove',[{x:x+dx,y:y+dy}]],['touchEnd',[]]])await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  await p.waitForTimeout(80)
  let next=await points()
  assert.notDeepEqual(next[i],old[i])
  for(let n=0;n<6;n++)if(n!==i&&(i!==6||n<4))assert.deepEqual(next[n],old[n])
  return next
 }
 await p.goto(process.argv[2]||'http://127.0.0.1:8734/')
 await p.evaluate(()=>{route('scan')
 const original=HTMLCanvasElement.prototype.toBlob
 HTMLCanvasElement.prototype.toBlob=function(cb,type){
 const t=performance.now()
 console.log('encoding',this.width,this.height)
 original.call(this,(blob)=>{ console.log('encoded after',performance.now()-t);cb(blob) },type)
 }
 const a=FoldEditor.correct;FoldEditor.correct=async(...args)=>{console.log('started correcting at',performance.now());const r=await a(...args);console.log('corrected at',performance.now());return r}});p.on('console',m=>console.log(m.text().slice(0,100)))
 await act(format);await act('start');await take('../demo/sophie.jpg');await act('both')
 const top=format==='top'
 const raw=await p.evaluate(top=>{
 const c=document.createElement('canvas'),ctx=c.getContext('2d')
 c.width=top?660:880;c.height=top?880:660
 ctx.fillStyle='#775542';ctx.fillRect(0,0,c.width,c.height)
 ctx.fillStyle='#f8eddc';ctx.fillRect(c.width*.11,c.height*.16,.78*c.width,.68*c.height)
 return c.toDataURL('image/jpeg',.98).split(',')[1]
 },top)
 await pick({name:'flat.jpg',mimeType:'image/jpeg',buffer:Buffer.from(raw,'base64')})
 await p.locator('.foldDesk').waitFor()
 assert.equal(await p.locator('.foldIntro h2').innerText(),'Set the fold')
 const first=await points()
 console.log('outlined',first)
 assert(Math.abs(first[0][0]-11)<.5&&Math.abs(first[0][1]-16)<.5)
 await drag(0,22,10)
 await drag(4,8,15)
 await drag(6,top?0:19,top?19:0)
 await act('resetPair');await p.locator('.foldDesk').waitFor()
 assert.deepEqual(first,await points())
 await act('splitPair')
 await p.locator('.splitPages').waitFor()
 await act('usePair');await act('skipBack')
 assert.equal(await p.locator('.review').count(),3)
 assert.deepEqual(errors,[])
 await p.close()
}
}finally{await b.close()}
})()
