const {webkit}=require('playwright-core');
const {documentTemplate}=require('../../../scripts/pack-tour.cjs');
const assert=require('node:assert/strict');
(async()=>{
const browser=await webkit.launch();
try{
const page=await browser.newPage({viewport:{width:414,height:810},hasTouch:true});
page.setDefaultTimeout(4000);
const errors=[];
page.on('pageerror',err=>errors.push(err.message.slice(0,120)));
for(const v of ['A','B'])for(const guide of ['explore','guided']){
await page.goto('about:blank');
await page.setContent('<script>window.onmessage=e=>window.last=e.data</script><iframe sandbox="allow-scripts" style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>');
await page.locator('iframe').evaluate((el,html)=>{el.srcdoc=html},documentTemplate().replace('__VARIANT__',v));
const frame=page.frameLocator('iframe'), root=frame.locator('#fkOnboarding');
const click=key=>frame.locator('[data-ob="'+key+'"]').last().click();
const step=()=>root.getAttribute('data-step');
const steps=[];
for(let n=0;n<21;n++){
 const s=await step();steps.push(s);
 if(s==='welcome')assert(await frame.locator('.welcomeArt').evaluate(el=>el.offsetHeight>100));
 if(s==='albums')assert.equal(await frame.locator('.obBook').count(),4);
 if(s==='route')await click(guide);
 else if(s==='example'){
  await click('sample');
  await frame.locator('#next').click();
  await frame.locator('#close').click();
  await frame.locator('[data-step]:not([data-step=example])').waitFor();
 }else if(s==='trial')await click(guide==='guided'?'trial':'bypass');
 else if(s==='why'){await click('motivations/sending');await click('next')}
 else if(s==='whose'){await click('kids');await frame.locator('[data-child]').first().fill('Test');await click('next')}
 else if(s==='albums'){await click('albums/Birthdays');await click('next')}
 else if(s==='privacy'){await click('next');break}
 else await click('next');
}
assert.deepEqual(steps.slice(-1),['privacy']);
assert.deepEqual(steps.slice(steps.indexOf('example')),v==='B'?['example','trial','privacy']:['example','privacy']);
assert(!steps.includes('account')&&!steps.includes('ready'));
await page.waitForFunction(()=>window.last==='foldkeep:account');
assert.deepEqual(errors,[]);
console.log(v,guide,steps.join(' '),'→ native account');
}
}finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,300));process.exitCode=1})
