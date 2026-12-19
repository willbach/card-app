const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('path')
const origin=process.argv[2]||'http://127.0.0.1:8734/'
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'})
const pub=publicKey.export({format:'der',type:'spki'})
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
;(async()=>{
let b=await chromium.launch({channel:'chrome'})
// Also support a source checkout with the API beside preview/.
const restored=path.resolve(__dirname,'../../card-app/api')
process.chdir(require('node:fs').existsSync(restored)?restored:path.resolve(__dirname,'../../../api'))
const {localPixel}=await import(require('node:url').pathToFileURL(path.resolve('tests/pixel-local.mjs')).href)
const mf=await localPixel(hash(pub),0,{secret:crypto.randomBytes(32).toString('hex'),verify:async()=>Response.json({admin:true})})
try{
const url=(await mf.ready).origin
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2,isMobile:true})
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B'})))
const errors=[]
let catalogWrites=0,offline=false,dirty=0,photos=0,hold=false,pending,failOne=false
p.on('pageerror',e=>{errors.push(e);console.error(e)})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,100))})
p.setDefaultTimeout(7500)
await p.exposeFunction('sendDraft',async(method,endpoint,chunks)=>{
 const body=Buffer.concat(chunks.map(s=>Buffer.from(s,'base64')))
 if(offline)return[0,[]]
 const nonce=crypto.randomBytes(16).toString('hex'),time=Math.floor(Date.now()/1000)
 const sig=crypto.sign('sha256',Buffer.from([method,endpoint,time,hash(body),nonce].join('\n')),privateKey)
 const opts={method,headers:{'X-Device-Public-Key':pub.toString('base64'),'X-Device-Signature':sig.toString('base64'),'X-Device-Timestamp':String(time),'X-Device-Nonce':nonce}}
 if(method==='PUT'){opts.body=body;opts.headers['Content-Type']=endpoint.includes('/images/')?'image/jpeg':'application/json'}
 if(method==='GET'&&endpoint.includes('/images/'))photos++
 if(method==='GET'&&endpoint.startsWith('/api/drafts/')&&!endpoint.includes('/images/')){
  if(hold)await new Promise(r=>pending=r)
  if(failOne){failOne=false;return [503,[]]}
 }
 if(method==='PUT'&&endpoint.endsWith('pixel_album_library_v1'))catalogWrites++
 const res=await fetch(url+endpoint,opts)
 const data=Buffer.from(await res.arrayBuffer())
 if(missAck&&method==='PUT'&&endpoint==='/api/benchmarks'){missAck=false;return[0,[]]}
 if(false){dirty++; const {payload}=JSON.parse(body);console.log(dirty,payload.stage,payload.nameValue,payload.turns)}
 if(res.status>=300)console.log(method,res.status,data.toString().slice(0,70))
 const output=[]
 for(let i=0;i<data.length;i+=98304)output.push(data.subarray(i,i+98304).toString('base64'))
 return [res.status,output]
})
await p.addInitScript(()=>{
 let verb,path,parts=[],result=[]
 window.FoldAccountBrowser={open(){}}
 window.FoldDrafts={benchmarkAvailable:()=>true,available:()=>true,start:(i,m,e)=>{verb=m;path=e;parts=[];return true},append:(i,b)=>{parts.push(b);return true},send:i=>{sendDraft(verb,path,parts).then(([code,chunks])=>{result=chunks;window.foldResult(i,code)});return true},read:()=>result.shift()||''}
})
const tap=s=>p.locator(s).first().click(),act=n=>tap('[data-do='+n+']')
const shot=async n=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.resolve(__dirname,'../../outputs/Fold-and-Keep-'+n+'.png')})}
const pick=async image=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),act('file')]);await f.setFiles(path.resolve(__dirname,image))}
const take=async image=>{await pick(image);await act('use')}
const first=()=>take('../demo/sophie.jpg')
const last=()=>take('../demo/note-sophie.jpg')
let missAck=false
const db=await mf.getD1Database('DB'),bucket=await mf.getR2Bucket('DRAFTS')
await db.prepare("INSERT INTO spread_access(owner) VALUES(?)").bind(hash(pub)).run()
const count=async()=>await db.prepare('select count(*) n from spread_examples').first('n')
await db.prepare("INSERT INTO pixel_links(device,expires,account_id,session_id) VALUES(?,?,?,?)").bind(hash(pub),Date.now()+300000,'testUser','testSession').run()
await p.goto(origin)
await p.waitForFunction(()=>window.DraftCloud?.benchEnabled())
// Build a paper spread in memory. No account, captured cards or external fixtures.
const jpeg=await p.evaluate(()=>{
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
 canvas.width=1400;canvas.height=1000
 ctx.fillStyle='#372d26';ctx.fillRect(0,0,1400,1000)
 ctx.fillStyle='#fffbec';ctx.fillRect(100,110,1200,780)
 ctx.fillStyle='#c1bba8';ctx.fillRect(697,110,6,780)
 return canvas.toDataURL('image/jpeg',.98).split(',')[1]
})
await tap('#add');await act('start');await first();await act('both')
await p.locator('[data-source=file]').setInputFiles({name:'spread.jpg',mimeType:'image/jpeg',buffer:Buffer.from(jpeg,'base64')})
await p.locator('.foldFrame .slider').first().press('Shift+ArrowLeft');await act('splitPair')
await p.waitForSelector('[data-do=usePair]');assert.equal(await count(),0)
offline=true;await act('usePair')
await p.waitForFunction(()=>document.querySelector('[data-cloud-status]')?.innerText.includes('Test photo pending'))
assert.equal(await count(),0)
offline=false;await p.evaluate(()=>window.dispatchEvent(new Event('online')))
await p.waitForFunction(()=>window.DraftCloud?.benchEnabled(),null,{timeout:16000})
await p.waitForTimeout(1400)
assert.equal(await count(),1)
await act('skipBack');await act('save')
await p.waitForTimeout(1000)
assert.equal(await count(),1)
const rec=await db.prepare('select * from spread_examples').first(),geo=JSON.parse(rec.geometry)
console.log(geo)
assert.equal(geo.width,1400);assert.equal(geo.height,1000);assert.equal(geo.pages.length,2);assert.equal(geo.auto.pages.length,2);assert.notDeepEqual(geo.pages,geo.auto.pages)
const bytes=Buffer.from(await (await bucket.get(rec.object_key)).arrayBuffer())
assert.equal(bytes.includes('Exif'),false)
await p.waitForTimeout(1400);await p.evaluate(()=>route('home'))
await p.waitForTimeout(800)
assert.equal(await p.locator('#cloudRecovery [data-cloud-status]').isVisible(),false)
assert.equal(await count(),1)
console.log('PASS offline start pending, auto recovery once and Home idle')
const settings=async()=>{await p.evaluate(()=>route('settings'));await p.locator('#keepSpreads').scrollIntoViewIfNeeded()}
await settings()
await p.waitForTimeout(400)

await p.setViewportSize({width:320,height:660})
missAck=true
await tap('#keepSpreads')
await p.waitForSelector('[data-bench-retry]:visible')
await tap('[data-bench-retry]')
await p.waitForFunction(()=>document.querySelector('#splitBench [role=status]').textContent.includes('Off'))
assert.equal(await count(),1)
const attempt=async()=>await p.evaluate(async geometry=>window.DraftCloud.benchmark({...geometry,file:await (await fetch('front.jpg')).blob()}),geo)
await attempt();await p.waitForTimeout(300)
assert.equal(await count(),1)
await tap('[data-purge]');await tap('[data-confirm]')
await p.waitForFunction(()=>document.querySelector('#splitBench [role=status]').textContent.includes('0 of 50'))
assert.equal(await count(),0)
assert.equal(await bucket.get(rec.object_key),null)
await p.reload()
await p.waitForFunction(()=>window.cards.length===1)
await settings()
await p.waitForFunction(()=>document.querySelector('#splitBench [role=status]').textContent.includes('Off'))
await tap('#keepSpreads')
await p.waitForFunction(()=>window.DraftCloud.benchEnabled())
await p.evaluate(()=>openDemo())
await p.evaluate(()=>route('settings'));assert.equal(await p.locator('#keepSpreads').count(),0)
await attempt()
await p.waitForTimeout(300)
assert.equal(await count(),0)
assert.deepEqual(errors,[])
console.log('PASS signed real canvas/acceptance, lost ack disable, purge, cold restore, demo')
}finally{await b.close();await mf.dispose()}
})().catch(e=>{console.error(e);process.exit(1)})
