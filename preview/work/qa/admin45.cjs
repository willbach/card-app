const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('path')
const origin=process.argv[2]||'http://127.0.0.1:8734/'
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'})
const pub=publicKey.export({format:'der',type:'spki'})
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
;(async()=>{
 const restored=path.resolve(__dirname,'../../card-app/api')
 process.chdir(require('node:fs').existsSync(restored)?restored:path.resolve(__dirname,'../../../api'))
 const {localPixel}=await import(require('node:url').pathToFileURL(path.resolve('tests/pixel-local.mjs')).href)
 let valid=true
 const secret=crypto.randomBytes(32).toString('hex'),token=crypto.randomBytes(32).toString('hex')
 const mf=await localPixel(hash(pub),0,{secret,verify:async req=>{
  if(req.method==='GET'){
   assert.equal(req.headers.get('authorization'),'Bearer '+token)
   return Response.json({admin:valid,userId:'testUser',sessionId:'testSession'})
  }
  assert.equal(req.headers.get('authorization'),'Bearer '+secret)
  return Response.json({admin:valid})
 }})
 const db=await mf.getD1Database('DB')
 await db.prepare('INSERT INTO spread_access(owner) VALUES(?)').bind(hash(pub)).run()
 let benchmarks=0
 const b=await chromium.launch({channel:'chrome'})
 try{
  const url=(await mf.ready).origin
  const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
  const errors=[]
  let flags=JSON.stringify({complete:true,variant:'B'}),writes=[],records=[]
  p.on('pageerror',e=>{errors.push(e);console.error(e)})
  p.setDefaultTimeout(7500)
  await p.exposeFunction('sendDraft',async(method,endpoint,chunks)=>{
   if(endpoint.startsWith('/api/benchmarks'))benchmarks++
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
   window.FoldAccountBrowser={version:()=>'0.45',open:challenge=>window.challenge=challenge}
   window.FoldDrafts={benchmarkAvailable:()=>true,available:()=>true,start:(i,m,e)=>{verb=m;path=e;parts=[];return true},append:(i,b)=>{parts.push(b);return true},send:i=>{sendDraft(verb,path,parts).then(([code,chunks])=>{result=chunks;window.foldResult(i,code)});return true},read:()=>result.shift()||''}
   window.FoldPreferences={read:()=>sessionStorage.mock??initial,write:data=>{sessionStorage.mock=data}}
  },flags)
  const tap=s=>p.locator(s).first().click(),act=n=>tap('[data-do='+n+']')
  await p.goto(origin)
  await p.waitForFunction(()=>DraftCloud.status().includes('connected'))
  const status=async()=>p.evaluate(()=>FoldAccess.check())
  const enter=async()=>p.evaluate(()=>route('settings'))
  const hide=async()=>{
   assert.equal(await p.locator('#fk-replay,#fk-paywall,#fk-variant,#splitBench,#fk-demo,#fkOnboarding,#firstDemo,[data-demo-albums]').count(),0)
   assert.equal(await p.evaluate(()=>window.isDemo),false)
  }
  await hide();await enter();await hide()
  assert.equal(await p.locator('#fk-firstName').count(),1)
  await p.evaluate(async()=>{
    await openDemo()
    await previewPreferences.replay('B')
    await previewPreferences.paywall()
    Onboarding.start({replay:true})
    Onboarding.paywall({})
    route('membership')
    renderSection('welcome')
    DraftCloud.benchmark({})
  })
  await hide()
  assert.equal(benchmarks,0)
  async function approve(){
   assert.equal(await p.locator('#aboutFold[open]').count(),0)
   assert.match(await p.innerText('#aboutFold summary'),/0.45/)
   await tap('#aboutFold summary')
   await tap('[data-login=start]');await tap('[data-login=open]')
   const challenge=await p.evaluate(()=>window.challenge)
   assert.equal(challenge.slice(-6).toUpperCase(),await p.innerText('#accountAccess strong'))
   const res=await fetch(url+'/api/account/approve',{method:'POST',headers:{Origin:'https://card-keeper.justinetien.com',Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({challenge})})
   assert.equal(res.status,200)
   assert(await status())
   await p.waitForSelector('#keepSpreads:enabled')
  }
  await approve()
  assert(benchmarks>0)
  for(const variant of ['B','C']){
   await p.selectOption('#fk-variant',variant)
   await tap('#fk-replay');await p.waitForSelector('#fkOnboarding')
   await tap('[data-ob=skip]')
  }
  await tap('#fk-paywall');await tap('[data-ob=cancel]')
  await tap('#fk-demo');await p.waitForSelector('#leaveDemo')
  valid=false
  assert(!await status())
  await enter();await hide()
  valid=true
  await approve()
  await tap('[data-login=logout]');await p.waitForSelector('[data-login=start]:enabled')
  await hide();assert(!await status())
  assert.deepEqual(errors,[])
  console.log('PASS signed-out, ordinary tools, signed challenge, admin demo, benchmark, revoked session and logout')
 }finally{await b.close();await mf.dispose()}
})().catch(err=>{console.error(err);process.exitCode=1})
