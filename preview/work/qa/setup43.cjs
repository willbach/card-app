const {chromium}=require('playwright-core'),assert=require('node:assert/strict')
const origin=process.argv[2]||'http://127.0.0.1:8734/'
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 for(const [width,variant] of [[320,'C'],[390,'B']]){
  const p=await b.newPage({viewport:{width,height:width===320?568:844},hasTouch:true,isMobile:true})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e);console.error(String(e))})
  p.setDefaultTimeout(5000)
  await p.addInitScript(v=>{if(!localStorage.getItem('fold.keep.setup.1'))localStorage.setItem('fold.keep.setup.1',JSON.stringify({variant:v}))},variant)
  await p.goto(origin)
  const tap=s=>p.locator(s).first().tap()
  const act=n=>tap('[data-do="'+n+'"]')
  const ob=n=>tap('#fkOnboarding [data-ob="'+n+'"]')
  const step=async n=>{
   assert.equal(await p.locator('#fkOnboarding').getAttribute('data-step'),n)
   assert(await p.locator('.obPage').evaluate(e=>e.scrollWidth<=e.clientWidth+1))
  }
  const go=async n=>{await step(n);await ob('next')}
  for(const n of ['welcome','intro0','intro1','intro2','founder'])await go(n)
  await ob(variant==='B'?'explore':'guided')
  if(variant==='C'){
   await p.fill('#obFirstName','Emilia')
   await ob('accent/sage');await go('name')
   await ob('motivations/handwriting');await go('why')
   await ob('recipients/me');await go('whose')
   await ob('quantity/many');await go('quantity')
   await ob('albums/Birthdays');await go('albums')
  }
  await step('example');await ob('sample')
  assert.equal(await p.locator('#viewer h1').innerText(),'Birthday wishes')
  assert.equal(await p.locator('#editDetails:visible,#editScans:visible').count(),0)
  await tap('#action');await p.waitForTimeout(800)
  await tap('#caption');await tap('#close')
  await p.setViewportSize({width:840,height:390})
  await tap('#sampleDone')
  await p.setViewportSize({width,height:width===320?568:844})
  if(await p.locator('#fkOnboarding').getAttribute('data-step')==='example')await ob('next')
  assert.equal(await p.evaluate(()=>cards.length),0)
  if(variant==='B'){await step('trial');await ob('trial')}
  else if(variant==='C')await go('privacy')
  await go('account');await step('ready')
  await ob('scan')
  if(variant==='C'){
   assert.equal(await p.locator('[data-do=batch]').getAttribute('aria-checked'),'true')
   await act('batch')
  }
  await act('postcard');await act('start')
  await p.locator('[data-source=file]').setInputFiles('../demo/sophie.jpg')
  await act('use');await act('skipBack')
  await p.locator('[placeholder="Card title"]').fill('A keepsake')
  await act('save')
  if(variant==='C'){
   await step('trial')
   assert(await p.locator('#fkOnboarding .obNote').evaluate(el=>el.getBoundingClientRect().bottom<=el.closest('.obPage').getBoundingClientRect().bottom+1))
   assert.match(await p.innerText('.obPlan'),/19.99/)
   assert.equal(await p.evaluate(()=>cards.length),0)
   assert(await p.evaluate(()=>Onboarding.back()))
   assert.equal(await p.locator('[placeholder="Card title"]').inputValue(),'A keepsake')
   await act('save');await ob('trial')
  }
  await act('done');await step('discovery');await ob('dismiss')
  assert.equal(await p.evaluate(()=>cards.length),1)
  if(variant==='C')assert.match(await p.innerText('#greet'),/Emilia/)
  const raw=await p.evaluate(()=>localStorage.getItem('fold.keep.setup.1'))
  assert(!/Emilia|handwriting|A keepsake/.test(raw))
  await p.reload()
  assert.equal(await p.locator('#fkOnboarding').count(),0)
  await tap('[aria-label="Settings"]')
  assert.equal(await p.locator('#fk-replay,#fk-paywall,#fk-variant').count(),0)
  assert.equal(await p.evaluate(()=>previewPreferences.get().variant),variant)
  assert.deepEqual(errors,[])
  console.log('PASS',width,'setup',variant,'birthday viewer, simulated trial, real photo, survey and private settings')
  await p.close()
 }
 }finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1})
