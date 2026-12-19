const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('path')
const origin=process.argv[2]||'http://127.0.0.1:8734/'
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'})
const pub=publicKey.export({format:'der',type:'spki'})
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
;(async()=>{
 const restored=path.resolve(__dirname,'../../card-app/api')
 process.chdir(require('node:fs').existsSync(restored)?restored:path.resolve(__dirname,'../../../api'))
 const {localPixel}=await import(require('node:url').pathToFileURL(path.resolve('tests/pixel-local.mjs')).href)
 const mf=await localPixel(hash(pub))
 const b=await chromium.launch({channel:'chrome'})
 try{
  const url=(await mf.ready).origin
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const errors=[]
  let flags=JSON.stringify({complete:true,variant:'B'}),writes=[],records=[]
  p.on('pageerror',e=>{errors.push(e);console.error(e)})
  p.setDefaultTimeout(7500)
  await p.exposeFunction('sendDraft',async(method,endpoint,chunks)=>{
   const body=Buffer.concat(chunks.map(s=>Buffer.from(s,'base64')))
   const nonce=crypto.randomBytes(16).toString('hex'),time=Math.floor(Date.now()/1000)
   const sig=crypto.sign('sha256',Buffer.from([method,endpoint,time,hash(body),nonce].join('\n')),privateKey)
   const opts={method,headers:{'X-Device-Public-Key':pub.toString('base64'),'X-Device-Signature':sig.toString('base64'),'X-Device-Timestamp':String(time),'X-Device-Nonce':nonce}}
   if(method==='PUT'){
    opts.body=body;opts.headers['Content-Type']=endpoint.includes('/images/')?'image/jpeg':'application/json'
    if(!endpoint.includes('/images/'))records.push(body.toString())
    if(endpoint.endsWith('pixel_album_library_v1'))writes.push(JSON.parse(body).payload)
   }
   const res=await fetch(url+endpoint,opts)
   const data=Buffer.from(await res.arrayBuffer()),out=[]
   for(let i=0;i<data.length;i+=98304)out.push(data.subarray(i,i+98304).toString('base64'))
   return [res.status,out]
  })
  await p.addInitScript(initial=>{
   let verb,path,parts=[],result=[]
   window.FoldDrafts={available:()=>true,start:(i,m,e)=>{verb=m;path=e;parts=[];return true},append:(i,b)=>{parts.push(b);return true},send:i=>{sendDraft(verb,path,parts).then(([code,chunks])=>{result=chunks;window.foldResult(i,code)});return true},read:()=>result.shift()||''}
   window.FoldPreferences={read:()=>sessionStorage.mock??initial,write:data=>{sessionStorage.mock=data}}
  },flags)
  const tap=s=>p.locator(s).first().click(),act=n=>tap('[data-do='+n+']')
  const known=async()=>p.waitForFunction(()=>['connected','Saved to'].some(x=>DraftCloud.status().includes(x)))
  const saved=async()=>{await p.waitForTimeout(1000);await p.waitForFunction(()=>DraftCloud.status().includes('Saved to'))}
  const scan=async()=>{
   await tap('#add')
   assert.match(await p.innerText('.fks'),/auto-save.*cloud/)
   await act('postcard');await act('start')
   await p.locator('[data-source=file]').setInputFiles(path.resolve(__dirname,'../demo/sophie.jpg'))
   await act('use');await act('skipBack')
  }
  await p.goto(origin);await known()
  await scan()
  await act('organize')
  await p.fill('#fk-title','First birthday')
  await p.fill('#fk-sender','Tia')
  await tap('.savebar .primary');await act('save')
  await p.waitForFunction(()=>cards.length===1)
  await saved()
  // A v0.42 collection has never recorded any setup preference.
  await p.evaluate(()=>{sessionStorage.mock='{}'})
  await p.reload();await known()
  await p.waitForFunction(()=>cards.length===1)
  assert.equal(await p.evaluate(()=>cards[0].title),'First birthday')
  await tap('#fkOnboarding [data-ob=skip]')
  assert.equal(await p.locator('#fkOnboarding:visible').count(),0)
  await p.evaluate(()=>route('settings'))
  await p.locator('#fk-firstName').pressSequentially('Charlotte')
  await p.evaluate(()=>previewPreferences.set({motivations:['grief'],recipients:['unsure'],reminderInterests:['memories'],childrenEnabled:true,accent:'sage',reduceMotion:true}))
  await saved()
  assert.equal(writes.filter(w=>w.firstName).length,1)
  assert.equal(writes.at(-1).firstName,'Charlotte')
  assert(!records.some(r=>/grief|unsure|reminderInterests/.test(r)))
  assert(!/grief|unsure|memories|Charlotte/.test(await p.evaluate(()=>sessionStorage.mock)))
  await p.reload();await known();await p.waitForFunction(()=>cards.length===1)
  assert.equal(await p.locator('#fkOnboarding:visible').count(),0)
  assert.match(await p.innerText('#greet h1'),/Charlotte/)
  assert.equal(await p.evaluate(()=>document.documentElement.dataset.accent),'sage')
  assert.equal(await p.evaluate(()=>previewPreferences.get().childrenEnabled),true)
  await p.evaluate(()=>route('settings'))
  assert.equal(await p.locator('#fk-replay,#fk-paywall,#fk-variant').count(),0)
  await p.evaluate(()=>route('home'))
  await p.evaluate(()=>previewPreferences.set({variant:'C',pendingTrial:true,trialPreview:false}))
  await scan();await act('save')
  assert.equal(await p.evaluate(()=>cards.length),1)
  await tap('[data-ob=cancel]')
  assert.equal(await p.locator('.review').count(),1)
  await act('save');await tap('[data-ob=trial]')
  await p.waitForFunction(()=>cards.length===2);await saved()
  await p.reload();await known();await p.waitForFunction(()=>cards.length===2)
  assert.equal(await p.evaluate(()=>cards.filter(c=>c.title==='First birthday').length),1)
  assert.equal(await p.evaluate(()=>previewPreferences.get().trialPreview),true)
  assert.deepEqual(errors,[])
  console.log('PASS upgrade, skip, nickname, private preferences, preserved cards, paywall cancel, first save and cold restart')
 }finally{await b.close();await mf.dispose()}
})().catch(err=>{console.error(err);process.exitCode=1})
