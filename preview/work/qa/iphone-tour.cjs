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
      const preview=choice!=='none';
      const hasReviews=v==='B'&&preview;
      await page.goto('about:blank');
      await page.setContent('<script>window.onmessage=e=>window.last=e.data</script><iframe sandbox="allow-scripts" style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>');
      await page.locator('iframe').evaluate((el,html)=>{el.srcdoc=html},documentTemplate().replace('__VARIANT__',v).replace('__PREVIEW_REVIEWS__',preview?'yes':'no'));
      const frame=page.frameLocator('iframe'), root=frame.locator('#fkOnboarding');
      const swipeBack=()=>root.evaluate(()=>window.foldKeepBack());
      const click=key=>frame.locator('[data-ob="'+key+'"]').last().click();
      const order=['welcome','intro0','founder','name','why','whose','albums',
        ...(hasReviews?['reviews']:[]),...(v==='A'?['example','privacy']:['trial']),'account'];
      const step=async expected=>{
        assert.equal(await root.getAttribute('data-step'),expected);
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
      await click('skip');
      await page.waitForFunction(()=>window.last==='foldkeep:login');
      await swipeBack();
      await step('welcome');
      assert(await frame.locator('.welcomeArt').evaluate(el=>el.offsetHeight>100));
      await root.evaluate(()=>{
        window.ReactNativeWebView={postMessage:data=>{
          if(data==='root'||data==='nested')window.backState=data;
          else window.parent.postMessage('foldkeep:'+data,'*');
        }};
      });
      await click('next');
      await step('intro0');
      assert.equal(await root.evaluate(()=>window.backState),'nested');
      await swipeBack();
      await step('welcome');
      assert.equal(await root.evaluate(()=>window.backState),'root');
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
      await swipeBack();
      await step('name');
      assert.equal((await input.inputValue()).trim(),'Test & Co');
      await click('next');
      if(choice!=='none')await click('motivations/'+choice);
      await click('next');
      await step('whose');
      assert.equal(await root.locator('h2').innerText(),'Whose cards will you keep?');
      assert.doesNotMatch(await root.innerText(),/question [12] of 2/i);
      const answers=root.locator('.obPick');
      assert.deepEqual((await answers.allInnerTexts()).map(label=>label.trim()),['My own','My children’s']);
      await click('recipients/me');
      const add=root.locator('[data-ob=child]'),kids=root.locator('[data-child]');
      assert.equal(await add.count(),0);
      await click('recipients/children');
      assert.equal(await answers.count(),2);
      assert.match(await add.innerText(),/Add a child profile/);
      if(choice!=='none'){
        await click('child');
        await kids.first().fill('  Robin  ');
        await click('child');
        await kids.last().fill('robin');
        await click('next');
        await step('whose');
        assert.match(await root.innerText(),/different nickname/);
        await kids.last().fill('All albums');
        await click('next');
        assert.match(await root.innerText(),/choose a name other than/i);
        await kids.last().fill('Sam');
        await click('child');
        await click('remove/2');
        assert.equal(await kids.count(),2);
        if(choice==='clutter'){
          await click('recipients/children');
          assert.equal(await kids.count(),0);
          assert.equal(await add.count(),0);
        }else if(process.env.TOUR_SHOTS){
          await page.screenshot({path:process.env.TOUR_SHOTS+'/'+v+'-profiles.png'});
        }
      }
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
        if(choice==='sending')assert.equal(await kids.last().inputValue(),'Sam');
        else assert.equal(await kids.count(),0);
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
          if(choice==='sending'){
            await swipeBack();
            await root.waitFor({state:'visible'});
            await step('example');
            await click('next');
          }else{
            await frame.locator('#close').click();
            await frame.locator('[data-step]:not([data-step=example])').waitFor();
          }
        }
      }else{
        if(hasReviews){
          await step('reviews');
          assert.equal(await root.locator('.obReviews figure').count(),3);
          assert.equal(await root.locator('blockquote').count(),0);
          await swipeBack();
          await step('albums');
          await click('next');
          await step('reviews');
          await click('next');
        }
        await step('trial');
        assert.doesNotMatch(await root.innerText(),/not now|continue without a trial/i);
        assert.equal(await root.locator('.obBottom button').count(),1);
        assert.equal(await root.locator('[data-ob=bypass]').count(),0);
        await swipeBack();
        await step(hasReviews?'reviews':'albums');
        await click('next');
        await step('trial');
        await click('trial');
      }
      if(v==='A'){
        await step('privacy');
        await click('next');
      }
      const expected='foldkeep:account:'+order.length+':#9e5259'+(choice==='sending'?':["Robin","Sam"]':'');
      await page.waitForFunction(message=>window.last===message,expected);
      // Native Back hides the account form and reveals this same document.
      if(v==='A'){
        await step('privacy');
        await swipeBack();
      }
      await step(v==='A'?'example':'trial');
      await swipeBack();
      if(hasReviews){await step('reviews');await swipeBack();}
      await step('albums');
      assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),choice==='sending'?2:0);
      assert.deepEqual(errors,[]);
      console.log(v,choice,'passed');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,300));process.exitCode=1})
