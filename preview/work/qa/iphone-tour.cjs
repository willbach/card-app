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
      const count={sending:3,clutter:6,none:2}[choice];
      const hasReviews=count>=3;
      const reviews=Array.from({length:count},(_,i)=>({
        quote:'<em>Test</em> '+('long review '.repeat(24)),author:'Author '+i
      }));
      await page.goto('about:blank');
      await page.setContent('<script>window.onmessage=e=>window.last=e.data</script><iframe sandbox="allow-scripts" style="border:0;position:fixed;inset:0;width:100%;height:100%"></iframe>');
      await page.locator('iframe').evaluate((el,html)=>{el.srcdoc=html},documentTemplate().replace('__STORE_MODE__',preview?'preview':'live').replace('__VARIANT__',v).replace('/* REVIEWS */[]',()=>JSON.stringify(reviews)));
      const frame=page.frameLocator('iframe'), root=frame.locator('#fkOnboarding');
      const swipeBack=()=>root.evaluate(()=>window.foldKeepBack());
      const click=key=>frame.locator('[data-ob="'+key+'"]').last().click();
      const order=['welcome','intro0','founder','name','why','whose','albums',
        'example',...(hasReviews?['reviews']:[]),...(v==='B'?['trial']:[]),'account'];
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
      await swipeBack();
      await step('welcome');
      assert(await frame.locator('.welcomeArt').evaluate(el=>el.offsetHeight>100));
      await root.evaluate(()=>{
        window.ReactNativeWebView={postMessage:data=>{
          if(data.startsWith('store:')){
            const {id,action,code}=JSON.parse(data.slice(6));
            const reply=code==='555555'?{error:'This code isn’t available.'}:
              action==='buy'?{done:true}:code==='123456'?{offer:'free'}:
              code==='012345'?{offer:'annual_promo',price:'$4.99'}:{offer:'annual',price:'$19.99'};
            setTimeout(()=>window.foldStoreReply({id,...reply}),5);
          }else if(data==='root'||data==='nested')window.backState=data;
          else window.parent.postMessage('foldkeep:'+data,'*');
        }};
      });
      assert.equal(await root.locator('.obTop button').innerText(),'Create account');
      await click('createAccount');
      if(v==='B'){
        await step('trial');
        await root.getByText('$19.99 / year',{exact:true}).waitFor();
        assert.equal(await page.evaluate(()=>window.last),'foldkeep:shown');
        await swipeBack();
        await step('welcome');
        await click('createAccount');
        await step('trial');
        await click('trial');
      }
      await page.waitForFunction(expected=>window.last===expected,'foldkeep:account:'+order.length+':#9e5259');
      if(v==='B')await swipeBack();
      await step('welcome');
      await click('skip');
      await page.waitForFunction(()=>window.last==='foldkeep:login');
      // Closing the native login overlay must reveal the same, live welcome step.
      await step('welcome');
      await click('next');
      await step('intro0');
      assert.equal(await root.evaluate(()=>window.backState),'nested');
      await swipeBack();
      await step('welcome');
      assert.equal(await root.evaluate(()=>window.backState),'root');
      await click('next');
      await step('intro0');
      assert.doesNotMatch(await root.innerText(),/box has to go/);
      assert.match(await root.innerText(),/Some things are too\s+special/i);
      await click('next');
      await step('founder');
      assert.match(await root.innerText(),/My three children love to draw and paint/);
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
      if(choice==='clutter')await click('motivations/artwork');
      await click('next');
      await step('whose');
      assert.equal(await root.locator('h2').innerText(),'What would you like to keep?');
      assert.doesNotMatch(await root.innerText(),/question [12] of 2/i);
      const answers=root.locator('.obPick');
      assert.deepEqual((await answers.allInnerTexts()).map(label=>label.trim()),['My cards','My children’s cards','My children’s artwork']);
      if(choice!=='none')await click('recipients/me');
      if(choice!=='clutter')await click('recipients/children');
      if(choice==='sending')await click('recipients/artwork');
      assert.equal(await answers.count(),3);
      assert.equal(await root.locator('[data-ob=child],[data-child],input').count(),0);
      assert.doesNotMatch(await root.innerText(),/add a child|child profile/i);
      const children=frame.locator('[data-ob="recipients/children"]');
      if(choice==='none')await click('recipients/children');
      assert.equal(await children.getAttribute('aria-pressed'),String(choice==='sending'));
      await click('next');
      await step('albums');
      assert.match(await root.innerText(),/Which albums would you like/i);
      assert.doesNotMatch(await root.innerText(),/optional|question 3/i);
      assert.deepEqual(await frame.locator('.obBook').evaluateAll(nodes=>nodes.map(n=>n.getAttribute('aria-label'))),
        ['Christmas cards','Birthday cards','Wedding cards','Family cards','First drawings','School artwork','Arts & crafts','Little masterpieces']);
      assert.equal(await frame.locator('.artCover path').evaluateAll(paths=>new Set(paths.map(p=>p.getAttribute('d'))).size),8);
      assert.equal(await next.innerText(),'Continue');
      assert(await next.isEnabled());
      if(choice==='sending'){
        await click('albums/Little masterpieces');
        if(process.env.TOUR_SHOTS)await page.screenshot({path:process.env.TOUR_SHOTS+'/'+v+'-artwork.png'});
      }
      if(choice!=='none'){
        await click('albums/Birthday cards');
        await click('albums/Family cards');
        await click('back');
        await step('whose');
        assert.equal(await children.getAttribute('aria-pressed'),String(choice==='sending'));
        assert.equal(await root.locator('[data-child],input').count(),0);
        await click('next');
        assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),choice==='sending'?3:2);
        if(choice==='clutter'){
          await click('albums/Birthday cards');
          await click('albums/Family cards');
        }
      }
      assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),choice==='sending'?3:0);
      assert.equal(await next.innerText(),'Continue');
      await click('next');
      await step('example');
      assert.match(await root.innerText(),/Open a little memory/);
      assert.equal(await root.locator('.obSample.drawing').count(),0);
      assert.match(await root.innerText(),/Open the card/);
      if(choice==='sending'){
        await click('switchExample');
        await root.locator('.obSample.drawing').click();
        await page.waitForFunction(()=>window.last==='foldkeep:sample:artwork');
        await click('switchExample');
      }
      if(choice!=='none'){
        await root.locator(choice==='sending'?'.obSample':'.obBottom [data-ob=sample]').click();
        await page.waitForFunction(()=>window.last==='foldkeep:sample');
        assert.equal(await root.locator('.obBottom [data-ob=next]').innerText(),'Continue');
        await step('example');
      }
      await click('next');
      if(hasReviews){
        await step('reviews');
        assert.equal(await root.locator('.obReviews figure').count(),Math.min(count,5));
        assert.equal(await root.locator('blockquote em').count(),0);
        assert.match(await root.locator('blockquote').first().innerText(),/<em>Test/);
        const scrolled=await root.locator('.obPage').evaluate(el=>{
          el.scrollTop=el.scrollHeight;
          return el.scrollTop>0 && el.querySelector('figure:last-child').getBoundingClientRect().bottom<=el.getBoundingClientRect().bottom+1;
        });
        assert.ok(scrolled);
        await swipeBack();
        await step('example');
        await click('next');
        await step('reviews');
        await click('next');
      }
      if(v==='B'){
        await step('trial');
        assert.match(await root.innerText(),/Organize albums for yourself and your children and see their artwork by age/);
        assert.doesNotMatch(await root.innerText(),/not now|continue without a trial/i);
        assert.equal(await root.locator('.obBottom button').count(),1);
        assert.equal(await root.locator('[data-ob=bypass]').count(),0);
        await swipeBack();
        await step(hasReviews?'reviews':'example');
        await click('next');
        await step('trial');
        await root.getByText('$19.99 / year',{exact:true}).waitFor();
        const field=frame.locator('#obPromo');
        const modal=frame.locator('dialog[open]');
        assert.equal(await field.count(),0);
        assert.equal(await root.locator('[data-ob=restore] + [data-ob=usePromo]').innerText(),'Use a promo');
        await click('usePromo');
        await field.fill('987');
        await swipeBack();
        assert.equal(await modal.count(),0);
        await step('trial');
        await click('usePromo');
        assert.equal(await field.inputValue(),'');
        await click('closePromo');
        await click('usePromo');
        if(process.env.TOUR_SHOTS&&choice==='sending')
          await page.screenshot({path:process.env.TOUR_SHOTS+'/B-modal.png'});
        await field.fill('12');
        await click('apply');
        assert.match(await root.innerText(),/six-digit/);
        await field.fill('555555');
        await click('apply');
        await root.getByText(/isn’t available/).waitFor();
        await field.fill('012345');
        await field.press('Enter');
        await modal.waitFor({state:'detached'});
        await root.getByText('$4.99 / year',{exact:true}).waitFor();
        if(choice!=='none'){
          await click('removePromo');
          await root.getByText('$19.99 / year',{exact:true}).waitFor();
          if(choice==='sending'){
            await click('usePromo');
            await field.fill('123456');
            await click('apply');
            await root.getByText('Free membership',{exact:true}).waitFor();
          }
        }
        await click('trial');
      }
      const prefix=v==='A'||choice==='clutter'?'':choice==='sending'?'promo:123456:':'promo:012345:';
      const expected='foldkeep:'+prefix+'account:'+order.length+':#9e5259'+(choice==='sending'?':children:Little masterpieces|Birthday cards|Family cards':choice==='clutter'?':children':':own');
      await page.waitForFunction(message=>window.last===message,expected);
      // Native Back hides the account form and reveals this same document.
      if(v==='B'){
        await step('trial');
        await swipeBack();
      }
      if(hasReviews){await step('reviews');await swipeBack();}
      await step('example');
      await swipeBack();
      await step('albums');
      assert.equal(await frame.locator('.obBook[aria-pressed=true]').count(),choice==='sending'?3:0);
      assert.deepEqual(errors,[]);
      console.log(v,choice,'passed');
    }
  }finally{await browser.close()}
})().catch(err=>{console.error(err.message.slice(0,300));process.exitCode=1})
