const {webkit}=require('playwright-core');
const {documentTemplate}=require('../../../scripts/pack-tour.cjs');
const assert=require('node:assert/strict');

(async()=>{
  const browser=await webkit.launch();
  try {
    const page=await browser.newPage({viewport:{width:414,height:810},hasTouch:true});
    page.setDefaultTimeout(5000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message.slice(0,120)));
    for(const v of ['A','B'])for(const choice of ['sending','clutter','none']){
      await page.goto('about:blank');
      await page.setContent('<script>window.onmessage=e=>window.last=e.data</script><iframe sandbox="allow-scripts" style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>');
      await page.locator('iframe').evaluate((el,html)=>{el.srcdoc=html},documentTemplate().replace('__VARIANT__',v));
      const frame=page.frameLocator('iframe'), root=frame.locator('#fkOnboarding');
      const click=key=>frame.locator('[data-ob="'+key+'"]').last().click();
      const step=async expected=>{
        assert.equal(await root.getAttribute('data-step'),expected);
        const order=['welcome','intro0','founder','name','why','whose','albums',v==='A'?'example':'trial','privacy','account'];
        const dots=root.locator('.obDots');
        assert.equal(await dots.locator('span').count(),order.length);
        assert.equal(await dots.getAttribute('aria-valuenow'),String(order.indexOf(expected)+1));
        assert.equal(await dots.locator('[aria-current=step]').count(),1);
        assert.equal(await dots.locator('span').nth(order.indexOf(expected)).getAttribute('aria-current'),'step');
        if(process.env.TOUR_SHOTS&&choice==='sending')
          await page.screenshot({path:process.env.TOUR_SHOTS+'/'+v+'-'+expected+'.png'});
      };
      await step('welcome');
      await page.waitForFunction(()=>window.last==='foldkeep:shown');
      assert(await frame.locator('.welcomeArt').evaluate(el=>el.offsetHeight>100));
      await click('next');
      await step('intro0');
      assert.match(await root.innerText(),/Less clutter.\s+All the memories/i);
      await click('next');
      await step('founder');
      await click('next');
      await step('name'); assert.match(await root.innerText(),/First name or nickname/i);
      const input=frame.locator('#obFirstName'),next=frame.locator('[data-ob=next]');
      assert.doesNotMatch(await root.innerText(),/optional|only used during this session|skip setup/i);
      assert(await input.evaluate(el=>el.required));
      assert(await next.isDisabled());
      await input.fill('   ');
      await input.press('Enter');
      assert(await next.isDisabled());
      await input.fill('  Test & Co  ');
      await click('next');
      await step('why');
      assert.equal(await root.locator('h2').innerText(),'What brings you here?');
      assert.doesNotMatch(await root.innerText(),/question [12] of 2/i);
      assert.match(await root.innerText(),/Test & Co/);
      await click('back');
      assert.equal((await input.inputValue()).trim(),'Test & Co');
      await click('next');
      if(choice!=='none')await click('motivations/'+choice);
      await click('next');
      await step('whose');
      assert.equal(await root.locator('h2').innerText(),'Whose cards will you keep?');
      assert.doesNotMatch(await root.innerText(),/question [12] of 2/i);
      await click('recipients/family');
      await click('next');
      await step('albums');
      assert.match(await root.innerText(),/Which albums would you like/i);
      assert.doesNotMatch(await root.innerText(),/optional|question 3/i);
      assert.equal(await frame.locator('.obBook').count(),4);
      assert.equal(await next.innerText(),'Continue');
      assert(await next.isEnabled());
      if(choice!=='none'){
        await click('albums/Birthdays');
        await click('albums/Family');
        await click('back');
        await step('whose');
        await click('next');
        assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),2);
        if(choice==='clutter'){
          await click('albums/Birthdays');
          await click('albums/Family');
        }
      }
      assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),choice==='sending'?2:0);
      assert.equal(await next.innerText(),'Continue');
      await click('next');
      if(v==='A'){
        await step('example');
        if(choice==='none')await click('next');
        else {
          await click('sample');
          await frame.locator('#next').click();
          await frame.locator('#close').click();
          await frame.locator('[data-step]:not([data-step=example])').waitFor();
        }
      }else{
        await step('trial');
        await click('back');
        await step('albums');
        await click('next');
        await step('trial');
        await click(choice==='sending'?'trial':'bypass');
      }
      await step('privacy');
      await click('next');
      await page.waitForFunction(()=>window.last==='foldkeep:account:10:#9e5259');
      assert.deepEqual(errors,[]);
      console.log(v,choice,'passed');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,300));process.exitCode=1})
