;(()=>{
// Presentation state belongs to this single walkthrough. Nothing here opens
// a checkout, reads credentials, creates an account or schedules a reminder.
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const get=()=>window.previewPreferences?.get?.()||{}
const set=patch=>window.previewPreferences?.set?.(patch)
const paths={
 back:'M14 5l-7 7 7 7',close:'M5 5l14 14M5 19L19 5',next:'M4 12h16m-6-6 6 6-6 6',
 check:'M4 12l5 5 11-11',heart:'M12 20C-5 10 5 0 12 7c7-7 17 3 0 13z',
 mail:'M3 5h18v14H3zM3 6l9 7 9-7',plus:'M4 12h16M12 4v16',lock:'M5 10h14v11H5zM8 10V7a4 4 0 018 0v3M12 14v3',
 cloud:'M6 18a4.5 4.5 0 010-9A6.2 6.2 0 0118 9a4.5 4.5 0 010 9z',
 house:'M3 11l9-8 9 8m-16-2v12h14V9M10 21v-8h4v8',sun:'M8 12a4 4 0 108 0 4 4 0 10-8 0M12 2v3M2 12h3M12 19v3M19 12h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2',
 card:'M5 6l10-3v15l-10 3V6zm10 0h5v15H5',scan:'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5M2 12h20',
 flower:'M12 12C-1 7 9-2 12 9c4-11 13-1 1 3 12 2 4 13-1 1-3 11-14 3-1-1zM12 13v9',
}
const glyph=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[id]+'"/></svg>'
const btn=(a,t,c='obMain',attrs='')=>'<button type="button" class="'+c+'" data-ob="'+esc(a)+'" '+attrs+'>'+t+'</button>'
const small=(a,t)=>btn(a,t,'obLink')
const head=(title,body='')=>'<div class="obHead"><h2>'+title+'</h2>'+(body?'<p>'+body+'</p>':'')+'</div>'
const note=t=>'<small class="obNote">'+t+'</small>'
const brand='<div class="obBrand">Fold <i>&amp;</i> Keep</div>'
const mark='<img class="obMark" src="mark.jpg" alt="">'
const art='<div class="welcomeArt" aria-hidden="true"><div class="backLetter"></div><img class="obRainbow" alt="" src="rainbow.jpg"><div class="flowerCard"></div><div class="envelope"><i></i><b></b><span>♥</span></div></div>'
const pick=(a,t,on,sub='')=>btn(a,'<span>'+t+(sub?'<small>'+sub+'</small>':'')+'</span><b>'+glyph('check')+'</b>','obPick','aria-pressed="'+on+'"')
const row=(icon,title,sub)=>'<div class="obRow">'+glyph(icon)+'<div><strong>'+title+'</strong><p>'+sub+'</p></div></div>'
const styles=document.createElement('style')
styles.textContent=`
#fkOnboarding{position:fixed;inset:0;z-index:9000;display:flex;justify-content:center;overflow:hidden;background:radial-gradient(ellipse at 50% 45%,#fffdf9 12%,#fbf5ed 65%,#f6ebe3);font:500 clamp(15px,4.1vw,17px)/1.4 Body,sans-serif;color:var(--ink);text-align:center;isolation:isolate}
#fkOnboarding .obSheet{display:flex;flex-direction:column;container-type:inline-size;width:min(100%,500px);height:100%;padding:max(9px,env(safe-area-inset-top)) clamp(18px,5.6vw,32px) max(env(safe-area-inset-bottom),12px)}
#fkOnboarding .obTop{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;min-height:44px;margin:0 -6px;font-size:.81em}
#fkOnboarding .obTop>:first-child{justify-self:start}
#fkOnboarding .obTop>:last-child{justify-self:end}
#fkOnboarding .obBrand{font:600 clamp(25px,7.7cqw,35px)/1 var(--serif);letter-spacing:-.043em;white-space:nowrap}
#fkOnboarding .obBrand i{color:#aa6066;font-style:italic}
#fkOnboarding .obTop .obBrand{font-size:clamp(20px,6.6cqw,26px)}
#fkOnboarding button{font:inherit;line-height:1.26;border-radius:12px;padding:4px;transition:background .16s}
#fkOnboarding button:active{filter:brightness(.91)}
#fkOnboarding button:disabled{opacity:.5;pointer-events:none}
#fkOnboarding :focus-visible{outline:2px solid var(--accent-deep);outline-offset:1px}
#fkOnboarding .obPage{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;display:flex;align-items:stretch;flex-direction:column;gap:clamp(12px,2.4dvh,23px);padding:10px 6px;margin:0 -6px;scrollbar-width:thin;scrollbar-color:#cead9566 transparent}
#fkOnboarding .obPage>:first-child{margin-top:auto}
#fkOnboarding .obPage>:last-child{margin-bottom:auto}
#fkOnboarding .obPage:focus{outline:none}
#fkOnboarding .obPlan>svg{margin:auto}
#fkOnboarding .obService{width:100%;border:1px solid #d5c1b2;border-radius:26px;background:#fff;min-height:51px;gap:12px}
#fkOnboarding .obService:first-child{background:#272321;border-color:#272321;color:#fff}
#fkOnboarding .obService svg{width:20px;height:20px}
#fkOnboarding .obPage>*{flex:none}
#fkOnboarding h2{font:600 clamp(30px,10.3cqw,44px)/1.01 var(--serif);letter-spacing:-.042em;text-wrap:balance;overflow-wrap:anywhere;color:var(--ink)}
#fkOnboarding h2 i{font-weight:550;color:var(--accent)}
#fkOnboarding p{font-size:.94em;line-height:1.49;font-weight:400;text-wrap:pretty;color:#654e42}
#fkOnboarding .obHead p{margin:12px auto 0;max-width:23em;text-wrap:balance}
#fkOnboarding .obKicker{font-size:.72em;letter-spacing:.14em;text-transform:uppercase;color:var(--accent-deep);font-weight:700}
#fkOnboarding .obNote{display:block;color:#70584a;font-size:.8em;line-height:1.45;text-wrap:pretty}
#fkOnboarding .obBottom{padding:9px 3px 0;display:flex;flex-direction:column;gap:3px}
#fkOnboarding .obMain,#fkOnboarding .obSecond{width:100%;min-height:53px;padding:13px 10px;background:var(--accent);color:white;font-weight:650;border-radius:28px;gap:8px}
#fkOnboarding .obMain svg{width:19px;height:19px}
#fkOnboarding .obSecond{background:#fffcf788;border:1px solid #c9ab9a;color:var(--accent-deep);margin-top:5px}
#fkOnboarding .obLink{color:var(--accent-deep);font-size:.9em;font-weight:600;align-self:center}
#fkOnboarding .obTop .obLink{font-size:1em}
#fkOnboarding [data-ob=createAccount]{white-space:nowrap}
@container (max-width:380px){
 #fkOnboarding[data-step=welcome] .obDots{gap:4px}
 #fkOnboarding[data-step=welcome] .obDots span:not([aria-current]){width:5px;height:5px}
}
#fkOnboarding .obMark{align-self:center;width:clamp(44px,9dvh,84px);height:auto;mix-blend-mode:multiply;mask-image:radial-gradient(ellipse,#000 47%,#000b 62%,transparent 75%)}
#fkOnboarding .welcomeArt{width:min(87cqw,38dvh);align-self:center}
#fkOnboarding .obWelcome{display:grid;justify-items:center;gap:5px}
#fkOnboarding .obWelcome .obBrand{font-size:clamp(41px,15cqw,64px)}
#fkOnboarding .obWelcome .obMark{width:clamp(50px,9dvh,92px)}
#fkOnboarding .obRainbow{position:absolute;width:69%;right:-2%;top:10%;transform:rotate(12deg);box-shadow:0 6px 12px #42241142}
#fkOnboarding .obTag{font:550 clamp(24px,7cqw,32px)/1.08 var(--serif);letter-spacing:-.026em}
#fkOnboarding .obTag i{color:#9e5259}
#fkOnboarding .obGroup{display:grid;gap:8px}
#fkOnboarding .obPick{display:flex;justify-content:space-between;text-align:left;background:#fffdfa;border:1px solid #e6d6c9;border-radius:15px;min-height:52px;padding:11px 14px;gap:10px;font-size:.94em}
#fkOnboarding .obPick small{display:block;font-size:.85em;color:#654e42;font-weight:400;margin-top:3px}
#fkOnboarding .obPick b,#fkOnboarding .obBook b{display:grid;place-items:center;flex:none;width:22px;height:22px;border-radius:50%;border:1px solid #c7b1a1;color:transparent}
#fkOnboarding b svg{width:15px;height:15px;stroke-width:2.5}
#fkOnboarding [aria-pressed=true]:is(.obPick,.obBook){background:var(--accent-soft);border-color:var(--accent)}
#fkOnboarding [aria-pressed=true] b{color:#fff;border-color:var(--accent);background:var(--accent)}
#fkOnboarding .obRow{display:flex;align-items:flex-start;text-align:left;gap:14px;padding:15px 0;border-bottom:1px solid #dfcbbb88}
#fkOnboarding .obRow:last-child{border:0}
#fkOnboarding .obRow svg{width:24px;color:var(--accent);margin-top:2px}
#fkOnboarding .obRow p{margin-top:4px;font-size:.87em}
#fkOnboarding .obRow strong{font-weight:650}
#fkOnboarding .obReviews{flex:none;display:grid;grid-template-columns:minmax(0,1fr);gap:14px}
#fkOnboarding .obReviews figure{margin:0;display:flex;align-items:center;text-align:left;gap:18px;padding:16px 18px;background:#fffaf3;border:1px solid #e8d7c6;box-shadow:0 3px 6px #603c240a;border-radius:10px}
#fkOnboarding .obReviews img{width:clamp(44px,14cqw,65px);aspect-ratio:3/4;object-fit:cover;box-shadow:0 2px 6px #603c2433;transform:rotate(-6deg)}
#fkOnboarding .obReviews figure:nth-child(even) img{transform:rotate(5deg)}
#fkOnboarding .obReviews figure>div{flex:1;min-width:0;overflow-wrap:anywhere}
#fkOnboarding .obReviews blockquote{margin:0 0 8px;font:550 1.25em/1.2 var(--serif)}
#fkOnboarding .obReviews figcaption{font-size:.82em;font-weight:600;color:var(--accent-deep)}
#fkOnboarding .obLetter{padding:clamp(19px,6cqw,35px);background:#fffaf0;border:1px solid #eadbca;border-radius:4px;box-shadow:0 6px 12px #73402a14;position:relative;text-align:left}
#fkOnboarding .obLetter p{font:550 clamp(20px,6.4cqw,26px)/1.26 var(--serif);color:var(--ink)}
#fkOnboarding .obLetter p+p{margin-top:.7em}
#fkOnboarding .obLetter i{display:block;font:600 italic 1.25em/1.1 var(--serif);color:var(--accent)}
#fkOnboarding .obLetter img{position:absolute;width:18%;bottom:18px;right:9%;transform:rotate(15deg)}
#fkOnboarding .obStill{position:relative;height:min(29dvh,64cqw);min-height:110px}
#fkOnboarding .obStill img{position:absolute;top:7%;height:85%;left:50%;width:auto;transform:translateX(-22%) rotate(9deg);box-shadow:1px 6px 12px #603c2444}
#fkOnboarding .obStill img:first-child{transform:translateX(-87%) rotate(-11deg)}
#fkOnboarding .obStill img:last-child{transform:translateX(-48%) rotate(-2deg);height:91%;top:3%}
#fkOnboarding .obStill.obTwo img:last-child{transform:translateX(-22%) rotate(7deg)}
#fkOnboarding .obDots{display:flex;gap:7px;justify-content:center}
#fkOnboarding .obDots span{display:block;background:#d7c4b8;width:7px;height:7px;border-radius:10px}
#fkOnboarding .obDots span[aria-current]{background:var(--accent);width:22px}
#fkOnboarding .obInput{display:flex;text-align:left;flex-direction:column;font-size:.9em;gap:6px;color:#664b40;font-weight:600}
#fkOnboarding input{width:100%;min-width:0;background:#fffdfa;border:1px solid #d5c1b2;border-radius:13px;padding:14px;color:var(--ink);font:500 16px/1.23 Body,sans-serif;user-select:text;-webkit-user-select:text}
#fkOnboarding .obInput>div{display:flex;align-items:center}
#fkOnboarding .obSwatches{display:flex;justify-content:center;gap:6px;align-items:flex-start}
#fkOnboarding .obSwatches button{font-size:.86em;flex-direction:column;gap:6px;flex:1}
#fkOnboarding .obSwatches b{width:46px;height:46px;display:grid;place-items:center;border-radius:50%;color:transparent;border:4px solid #fffaf6;box-shadow:0 0 0 1px #bda89a}
#fkOnboarding .obSwatches [aria-pressed=true] b{box-shadow:0 0 0 2px var(--ink);color:white}
#fkOnboarding .obBooks{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px;padding:0;align-items:start}
#fkOnboarding .obBook{position:relative;display:flex;flex-direction:column;min-width:0;padding:7px;background:transparent;border:1px solid transparent;gap:7px}
#fkOnboarding .obBook>b{background-color:#fffdf6;box-shadow:0 1px 3px #26100420}
#fkOnboarding .obBook[aria-pressed=true]>b{background:var(--accent)}
#fkOnboarding .obBook>.boundBook{width:100%}
#fkOnboarding .obBook img{width:100%;aspect-ratio:3/4;object-fit:cover}
#fkOnboarding .obPlan{padding:18px 10px;border:1px solid #d4b895;border-radius:16px;background:#fffcf6;display:grid;gap:6px}
#fkOnboarding .obPlan strong{font:600 clamp(24px,8cqw,36px)/1.1 var(--serif)}
#fkOnboarding .obSample{align-self:center;padding:0;min-height:0;box-shadow:0 6px 16px #542a2229;border-radius:3px;transform:rotate(-4deg);margin:7px 0}
#fkOnboarding .obSample img{height:min(32dvh,70cqw);display:block}
#fkOnboarding .obSample.drawing img{height:auto;width:min(78cqw,45dvh)}
#fkOnboarding .obStill.obTwo img:last-child[src="rainbow.jpg"],#fkOnboarding[data-step=intro0] .obStill.obTwo img:last-child{height:auto;width:64%;top:24%;left:45%}
#fkOnboarding .obError{font-size:.89em;color:#9b3233}
@media(max-height:735px){
 #fkOnboarding[data-step=trial] .obMark,#fkOnboarding[data-step=trial] .obHead p{display:none}
 #fkOnboarding[data-step=trial] .obRow{padding-block:7px}
 #fkOnboarding[data-step=trial] .obPlan{padding-block:9px;gap:3px}
 #fkOnboarding[data-step=trial] .obPage{gap:9px}
}
@media(max-height:680px){
 #fkOnboarding .obPage{gap:12px;padding-block:6px}
 #fkOnboarding .obMain,#fkOnboarding .obSecond{min-height:46px;padding:10px}
 #fkOnboarding .obPick{min-height:44px;padding:8px 11px}
 #fkOnboarding .obGroup{gap:6px}
 #fkOnboarding .obHead p{margin-top:8px}
 #fkOnboarding .obRow{padding-block:10px}
 #fkOnboarding .obLetter p{font-size:19px}
 #fkOnboarding .obTag{font-size:26px}
 #fkOnboarding .welcomeArt{width:min(75cqw,30dvh)}
}
@media(max-height:420px) and (orientation:landscape){
 #fkOnboarding .obSheet{width:min(100%,720px);display:grid;grid-template-rows:auto minmax(0,1fr);grid-template-columns:minmax(0,1fr) min(31vw,220px);column-gap:18px}
 #fkOnboarding .obTop{grid-column:1/-1}
 #fkOnboarding .obBottom{justify-content:center}
 #fkOnboarding h2{font-size:28px}
 #fkOnboarding .obWelcome .obMark{display:none}
 #fkOnboarding .obWelcome .obBrand{font-size:30px}
 #fkOnboarding .obTag{font-size:22px}
 #fkOnboarding .obPage{gap:8px}
}
`
document.head.append(styles)
let active=null
function mount(options,initial='welcome'){
 active?.close()
 const prefs=get(),cloud=!!window.DraftCloud
 const variant=options.variant||prefs.variant||'B'
 const root=document.createElement('section')
 root.id='fkOnboarding'
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true')
 root.setAttribute('aria-label','Welcome to Fold & Keep')
 const behind=[...document.body.children].filter(el=>el.matches('div,main,section,nav')&&!el.inert)
 const visible=on=>{root.hidden=!on;behind.forEach(el=>{el.inert=on})}
 document.body.appendChild(root)
 visible(true)
 const state={
  motivations:[...(prefs.motivations||[])],recipients:[...(prefs.recipients||[])],
  reminderInterests:[...(prefs.reminderInterests||[])],guide:'guided',
  firstName:prefs.firstName||'',accent:prefs.accent||'rose',
  childrenEnabled:prefs.childrenEnabled??!!window.hasChildren?.(),children:options.openAccount?[]:[''],albums:[],scope:false,
  quantity:'',batchInterest:false,source:''
 }
 const storeMode=options.storeMode
 const hasStore=storeMode==='sandbox'||storeMode==='live'||storeMode==='preview'
 let offer='annual',promo='',price='',request=0,busy=false,storeError=''
 function closePromo(){
  const dialog=root.querySelector('.obPromo')
  if(!dialog)return false
  request++
  busy=false
  dialog.close()
  dialog.remove()
  root.querySelector('[data-ob=usePromo]')?.focus({preventScroll:true})
  return true
 }
 function openPromo(){
  if(busy||current!=='trial'||root.querySelector('.obPromo'))return
  const dialog=document.createElement('dialog')
  dialog.className='obPromo'
  dialog.setAttribute('aria-labelledby','promoTitle')
  dialog.innerHTML='<h2 id="promoTitle">Use a promo</h2>'+
   '<label for="obPromo">Enter your six-digit code</label>'+
   '<input id="obPromo" inputmode="numeric" maxlength="6" autocomplete="off" enterkeyhint="done" aria-describedby="promoError" autofocus>'+
   '<div class="obError" id="promoError" role="alert"></div>'+
   btn('apply','Apply code')+small('closePromo','Cancel')
  dialog.oncancel=e=>{e.preventDefault();closePromo()}
  root.appendChild(dialog)
  dialog.showModal()
  dialog.querySelector('input').focus()
 }
 function sendStore(action){
  if(busy||current!=='trial')return
  const dialog=root.querySelector('.obPromo')
  const field=dialog?.querySelector('input')
  const apply=dialog?.querySelector('[data-ob=apply]')
  const code=action==='apply'?field.value.trim():promo
  if(action==='apply'&&!/^\d{6}$/.test(code)){
   dialog.querySelector('.obError').textContent='Enter a six-digit promo code.'
   field.focus()
   return
  }
  const id=++request
  busy=true
  storeError=''
  window.foldStoreReply=result=>{
   if(result.id!==id||request!==id||current!=='trial')return
   busy=false
   if(dialog){
    if(!result.offer){
     field.readOnly=apply.disabled=false
     apply.textContent='Apply code'
     dialog.querySelector('.obError').textContent=result.error||'Please try again.'
     field.focus()
     return
    }
    closePromo()
   }
   if(result.done){
    if(action==='restore'){promo=price='';offer='annual'}
    render()
    return next()
   }
   if(result.offer){
    promo=code
    offer=result.offer
    price=result.price||''
   }
   storeError=result.error||''
   render()
  }
  if(dialog){
   field.readOnly=apply.disabled=true
   apply.textContent='Checking…'
   dialog.querySelector('.obError').textContent=''
  }else render()
  window.ReactNativeWebView.postMessage('store:'+JSON.stringify({id,action,code,price}))
 }
 let current=initial,history=[],nameEdited=false,changedKids=false,trialPassed=false,sampleSeen=false
 const why=[['clutter','Make space at home'],['handwriting','Keep their handwriting'],['artwork','Save my children’s artwork'],['moving','Take memories on a move'],['children','Organize family memories'],['grief','Remember someone I miss'],['sending','Stay in touch with people'],['love','Keep special cards and letters']]
 const whose=[['me','My cards'],['children','My children’s cards'],['artwork','My children’s artwork']]
 let showDrawing=false
 if(!options.openAccount)whose.push(['family','My family’s'],['other','Someone else’s'],['unsure','I’m not sure yet'])
 const interests=[['birthdays','Birthday cards'],['christmas','Christmas cards'],['thank','Thank-you notes']]
 const quantity=[['one','A few cards'],['some','A small stack'],['many','A box or more'],['none','I’m just looking']]
 const sources=[['friend','A friend or relative'],['social','Social media'],['whatsapp','WhatsApp'],['search','Search or an app store'],['other','Somewhere else']]
 const palette={rose:['Dusty rose','#9e5259','#7d3940','#f6e2de'],sage:['Sage','#576849','#405234','#e4eadc'],espresso:['Espresso','#493324','#402718','#ebdfd3']}
 const previewColor=()=>['--accent','--accent-deep','--accent-soft'].forEach((key,i)=>root.style.setProperty(key,palette[state.accent][i+1]))
 previewColor()
 const sending=()=>state.motivations.includes('sending')
 const meaningful=()=>state.motivations.some(x=>['clutter','moving','children','handwriting','love'].includes(x))
 const third=()=>sending()?'reminders':meaningful()?'quantity':'albums'
 const question=n=>options.openAccount?'':'<div class="obKicker">Question '+n+' of 3</div>'
 const list=(key,choices)=>'<div class="obGroup">'+choices.map(([value,label,sub])=>pick(key+'/'+value,label,Array.isArray(state[key])?state[key].includes(value):state[key]===value,sub)).join('')+'</div>'
 const personalize=()=>state.motivations.includes('grief')?'Keep their words close.':state.motivations.includes('children')?'Keep the stories they’ll grow into.':sending()?'A little help staying in touch.':'A place for your memories.'
 const illustration=(a,b,c)=>'<div aria-hidden="true" class="obStill '+(!c?'obTwo':'')+'"><img src="'+a+'" alt=""><img src="'+b+'" alt="">'+(c?'<img src="'+c+'" alt="">':'')+'</div>'
 const intros=[
  [illustration('sophie.jpg','rainbow.jpg'),'Some things are too<br><i>special to throw away.</i>','Keep the handwriting in a birthday card and the colors of a first drawing.'],
  [illustration('left.jpg','right.jpg'),'Their words, in<br><i>their own hand.</i>','Photograph each side, then swipe to open a card and zoom in on every little detail.'],
  [illustration('birthday-left.jpg','note-sophie.jpg'),'A little thought<br><i>goes a long way.</i>','Keep track of thank-you notes, birthdays and the people you want to send a card to.']
 ]
 const reviews=(options.reviews||[]).slice(0,5)
 const showReviews=options.openAccount&&reviews.length>=3
 const steps=()=>{
  const setup=options.openAccount
   ? ['welcome','intro0','founder','name','why','whose','albums']
   : ['welcome','intro0','intro1','intro2','founder','route',
      ...(state.guide==='guided'?['name','why','whose',third(),...(third()==='albums'?[]:['albums'])]:[])]
  const ending=variant==='B'?['trial']:variant==='C'?['privacy']:[]
  return [...setup,'example',...(showReviews?['reviews']:[]),...ending,'account','ready']
 }
 function close(){
  if(!root.isConnected)return
  visible(false);root.remove()
  document.removeEventListener('keydown',keys,true)
  if(active?.root===root)active=null
 }
 function finish(callback){close();callback?.()}
 function go(step){
  history.push(current);current=step;render()
 }
 function createAccount(shortcut){
  const step='account:'+(steps().indexOf('account')+1)+':'+palette[state.accent][1]
  const prefix=current==='trial'&&promo?'promo:'+promo+':':''
  // A shortcut skips the survey. Leave existing album preferences alone.
  if(shortcut)return options.openAccount(prefix+step)
  const wantsChildren=state.motivations.includes('artwork')||state.recipients.some(k=>k==='children'||k==='artwork')
  const childAlbums=wantsChildren?'children':'own'
  return options.openAccount(prefix+step+':'+childAlbums+(state.albums.length?':'+state.albums.join('|'):''))
 }
 function next(){
  if(options.openAccount&&current==='name'&&!state.firstName.trim())return
  const order=steps()
  const target=order[order.indexOf(current)+1]||'ready'
  // The Expo app owns real credentials. Never open the simulated account page there.
  if(target==='account' && options.openAccount)return createAccount(history[history.length-1]==='welcome')
  go(target)
 }
 function back(){
  if(root.hidden||!root.isConnected)return false
  if(closePromo())return true
  if(current==='discovery'){dismissSurvey();return true}
  if(initial==='trial'){finish(options.cancel);return true}
  if(current==='trial'){request++;busy=false;storeError=''}
  if(history.length){current=history.pop();render()}
  else finish(options.skip)
  return true
 }
 function keys(e){
  if(root.hidden)return
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();back()}
  else if(e.key==='Enter'&&e.target.matches('input')){e.preventDefault();root.querySelector(e.target.id==='obPromo'?'[data-ob=apply]':'[data-ob=next]')?.click()}
  else if(e.key==='Tab'){
   const els=(root.querySelector('.obPromo')||root).querySelectorAll('button:not(:disabled),input')
   if(e.target===els[0]&&e.shiftKey){e.preventDefault();els[els.length-1]?.focus()}
   if(e.target===els[els.length-1]&&!e.shiftKey){e.preventDefault();els[0]?.focus()}
  }
 }
 function render(){
  if(!nameEdited)state.firstName=get().firstName||''
  if(!options.openAccount&&current==='whose'&&!changedKids)state.childrenEnabled=window.FamilyAlbums?.enabled()??get().childrenEnabled??!!window.hasChildren?.()
  const {accent,childrenEnabled,children,albums}=state
  const recipients=state.recipients
  let body='',footer=btn('next','Continue'),topRight=small('skip',options.replay?'Exit setup':'Skip setup')
  let middle=brand
  let topLeft=btn('back',glyph('back'),'obBack','aria-label="Back"')
  if(current.startsWith('intro')){
   const i=+current.slice(-1),[image,title,desc]=intros[i]
   middle='<div class="obDots" aria-label="Introduction '+(i+1)+' of 3">'+intros.map((_,j)=>'<span '+(i===j?'aria-current="step"':'')+'></span>').join('')+'</div>'
   topRight=small('skipIntro','Skip intro')
   body=image+head(title,desc)
   footer=btn('next',i===2?'Continue':'Next '+glyph('next'))
  }
  switch(current){
   case 'welcome':
    topLeft='<span></span>';middle='<span></span>';topRight=options.replay?small('skip','Exit setup'):'<span></span>'
    body='<div class="obWelcome">'+mark+brand+'</div>'+art+'<div class="obTag">A lifetime of little memories,<br><i>always with you.</i></div>'
    footer=btn('next','Get started '+glyph('next'))+small('skip',options.replay?'Return to Settings':'Skip setup and open my collection')
    break
   case 'founder':
    body='<div class="obKicker">A note from our founder</div><div class="obLetter"><p>When I started travelling, I had boxes of cards I couldn’t take with me and couldn’t bear to leave behind. That’s how Fold &amp; Keep began.</p><p>My three children love to draw and paint. Every time they hand me a picture, I wish I could keep everything.</p><p>I hope you’ll find a home here for the handwriting and little brushstrokes you love.</p><p>With love,<i>Justine ♡</i></p>'+mark+'</div>'
    break
   case 'route':
    body=illustration('james.jpg','sophie.jpg')+head('Where would you<br><i>like to begin?</i>')+
      '<div>'+row('flower','Guide me','Answer three quick questions to make this space yours.')+row('card','Let me explore','Skip the questions and explore a sample card.')+'</div>'
    footer=btn('guided','Guide me')+btn('explore','Let me explore','obSecond')
    break
   case 'name':
    body=mark+head('Make it <i>yours.</i>','What would you like us to call you?')+
     (options.openAccount
      ? '<label class="obInput">First name or nickname<input id="obFirstName" required autocomplete="nickname" enterkeyhint="next" maxlength="40" placeholder="Your first name or nickname" value="'+esc(state.firstName)+'"></label>'
      : '<label class="obInput">First name or nickname · optional<input id="obFirstName" autocomplete="off" maxlength="40" placeholder="Your name" value="'+esc(state.firstName)+'"></label>'+
        note(cloud?'If entered, your nickname is saved with your cloud collection.':'Your nickname is only used during this session.'))+
     '<div class="obKicker">Choose a button colour</div><div class="obSwatches">'+Object.entries(palette).map(([v,[label,color]])=>btn('accent/'+v,'<b style="background:'+color+'">'+glyph('check')+'</b>'+label,'','aria-pressed="'+(accent===v)+'"')).join('')+'</div>'
    break
   case 'why':
    body=question(1)+head('What brings you here?',options.openAccount
     ? 'Hi, '+esc(state.firstName.trim())+'. Choose any that feel like you, or just continue.'
     : 'Choose any that feel like you, or just continue.')+list('motivations',why)
    break
   case 'whose':
    body=question(2)+head('What would you like to keep?',options.openAccount?'Choose as many as you like.':'Choose as many as you like.')+list('recipients',whose)
    if(options.openAccount)break
    body+=
     pick('kids','Show child profiles',childrenEnabled,'Give each child a space in Albums.')+
     (childrenEnabled?'<div class="obGroup">'+children.map((name,i)=>'<label class="obInput">Child’s name · optional<div><input autocomplete="off" data-child="'+i+'" maxlength="36" placeholder="First name or nickname" value="'+esc(name)+'">'+(children.length>1?btn('remove/'+i,glyph('close'),'','aria-label="Remove child '+(i+1)+'"'):'')+'</div></label>').join('')+
     small('child',glyph('plus')+' Add another child')+note((cloud?'Names are saved with your cloud collection. ':'')+'You can add photos later in Albums.')+'</div>':'')+'<div class="obError" role="alert"></div>'
    break
   case 'quantity':
    body=question(3)+head('How many cards are waiting?','We can help you scan a stack in one sitting.')+list('quantity',quantity)+
     ((state.quantity==='many'||state.quantity==='some')?pick('batch','Start in batch mode',state.batchInterest,'Review each card now or fill in the details at the end.'):'')
    break
   case 'reminders':
    body=question(3)+head('What would you like help remembering?','Pick any that matter to you.')+list('reminderInterests',interests)+
     pick('reminderInterests/memories','Revisit old memories',state.reminderInterests.includes('memories'),'Only if you choose to.')+
     (meaningful()?pick('batch','Start in batch mode',state.batchInterest,'Handy if you have a stack of cards waiting.'):'')+
     note('These are preferences for this preview. Nothing will be scheduled and no notifications will be sent.')
    break
   case 'albums':{
    const covers=(window.starterCovers?.()||[]).filter(({name})=>name!=='Paintings'&&name!=='Preschool')
    const heading=options.openAccount?'':third()==='albums'?question(3):'<div class="obKicker">Optional</div>'
    body=heading+head('Which albums would you like?',options.openAccount?'Tap a cover to select it. You can add more albums later.':'Select covers to create when you finish. You can always add more.')+
     '<div class="obBooks fk">'+covers.map(({name,html})=>btn('albums/'+name,html+'<b>'+glyph('check')+'</b>','obBook','aria-label="'+esc(name)+'" aria-pressed="'+albums.includes(name)+'"')).join('')+'</div>'+
     (childrenEnabled&&children.some(n=>n.trim())&&albums.length?pick('scope','Share these albums across my children’s sections',state.scope,'Leave off to keep them in My albums.'):'')+
     (options.openAccount?'':note(cloud?'Created albums are saved with your cloud collection.':'Albums in this preview last for this session.'))
    footer=btn('next',options.openAccount?'Continue':albums.length?'Create '+albums.length+(albums.length===1?' album':' albums')+' at finish':'Continue without albums')
    break
   }
   case 'example':{
    if(root.dataset.step!=='example')showDrawing=false
    const drawing=showDrawing
    if(options.openSample){
      body=head('Open a little <i>memory.</i>',drawing?'Tap the drawing, then pinch to see each crayon mark.':'Tap the card, then swipe left to open it. Tap either page to zoom in.')+
        btn('sample',drawing?'<img src="rainbow.jpg" alt="Crayon rainbow">':'<img src="sophie.jpg" alt="Illustrated birthday cake">',drawing?'obSample drawing':'obSample')+
        small('switchExample',drawing?'Try the birthday card':'Try the drawing')+note('No camera access needed.')
      footer=sampleSeen?btn('next','Continue')+small('sample','Open again'):
        btn('sample',drawing?'Open the drawing':'Open the card')+small('next','Skip example')
      break
    }
    body=head('Open a little <i>memory.</i>','Tap the card, then swipe left to open it. Tap either page to zoom in.')+
     btn('sample','<img src="sophie.jpg" alt="Illustrated birthday cake">','obSample','aria-label="Open example birthday card"')+note('An example card. No camera access needed.')
    footer=options.openSample&&sampleSeen?btn('next','Continue')+small('sample','Open again'):
     btn('sample',sampleSeen?'Open again':'Open the card')+small('next',sampleSeen?'Continue':'Skip example')
    break
   }
   case 'privacy':
    body=mark+head('Your cards are personal.')+'<div>'+
     row('cloud',options.openAccount?'Private cloud storage':cloud?'Your scans auto-save':'A practice collection',options.openAccount?'After sign-in, your scans upload to your account while you edit them.':cloud?'Your photos and unfinished scans are sent to cloud storage while you scan, even before you save a card.':'Cards and photos stay in memory and disappear when you reload this preview.')+
     row('lock','You choose what to share','Scanning a card doesn’t send it to the person who wrote it.')+
     row('scan','Camera or gallery','You decide when to take a photo or choose one you already have.')+'</div>'
    break
   case 'account':
    body=mark+'<div class="obKicker">Account preview</div>'+head('One home for<br><i>your cards.</i>','Choose how you’d like to sign in.')+
     '<div class="obGroup">'+
     btn('next','<svg viewBox="0 0 24 24" aria-hidden="true"><path style="fill:currentColor;stroke:none" d="M17.3 1c.2 2.4-1.6 5-4.9 5.2C12.2 3.8 14.4 1.3 17.3 1zM21 8.3c-3.8 2.2-3.5 7.1.5 8.7-1 2.4-2.9 6.1-5.2 6-1.6 0-2.4-1.1-4.3-1.1S9 23 7.7 23C5.4 23 2 17.5 2 13.2 2 8.7 4.7 6.5 7.8 6.5c1.7 0 3 1.1 4.3 1.1 1.2 0 2.9-1.2 4.8-1.2 1.7 0 3.2.7 4.1 1.9z"/></svg>Continue with Apple','obService')+
     btn('next','<b aria-hidden="true" style="color:#3669b8;font:700 21px Arial">G</b> <span>Continue with Google</span>','obService')+
     btn('next',glyph('mail')+' Continue with email','obService')+'</div>'+
     note('Preview only. Each option simulates signing in. No credentials are collected and no account is created.')
    footer=small('next','Continue as a preview user')
    break
   case 'reviews':{
    const art=['anna.jpg','sophie.jpg','james.jpg','ella.jpg','dad.jpg']
    body=head('Notes from<br><i>our community.</i>')+
     '<div class="obReviews">'+reviews.map((review,i)=>
      '<figure><img alt="" src="'+art[i]+'"><div>'+
      '<blockquote>“'+esc(review.quote)+'”</blockquote>'+
      (review.author?'<figcaption>'+esc(review.author)+'</figcaption>':'')+
      '</div></figure>').join('')+'</div>'
    break
   }
   case 'trial':
    topRight=initial==='trial'?btn('cancel',glyph('close'),'','aria-label="Close and return"'):'<span></span>'
    topLeft=initial==='trial'?'<span></span>':topLeft
    body=mark+head('Keep every little memory.','Revisit handwritten notes and first drawings on your devices.')+
     '<div>'+row('card','Unlimited cards and artwork','Save every page, drawing and detail.')+row('cloud','Private cloud storage','Organize albums for yourself and your children and see their artwork by age.')+'</div>'+
     '<div class="obPlan"><div class="obKicker">Annual membership</div><strong>7 days free</strong><p>Then $19.99 per year</p></div>'+
     note('Preview only. No subscription starts, no payment details are collected and you won’t be charged.')
    footer=btn('trial','Try the 7-day trial preview')
    if(hasStore){
     const preview=storeMode==='preview',free=offer==='free'
     const disabled=busy?'disabled':''
     const title=free?'Free membership':price?esc(price)+' / year':'Annual membership'
     const detail=free?'Sign in to save free access to your account. No payment required.':
      preview?'Preview only. You won’t be charged.':storeMode==='sandbox'?'Apple sandbox · Test purchase only.':'Renews annually until canceled. Manage in your App Store settings.'
     body=body.slice(0,body.indexOf('<div class="obPlan">'))+
      '<div class="obPlan"><div class="obKicker">'+(promo?'Promo applied':'Fold &amp; Keep')+'</div><strong>'+title+'</strong><p>'+detail+'</p></div>'+
      (storeError?'<div role="alert" class="obError">'+esc(storeError)+'</div>':'')+
      '<div class="obLegal">'+btn('restore','Restore purchase','obLink',disabled)+
       (promo?btn('removePromo','Remove code','obLink',disabled):btn('usePromo','Use a promo','obLink',disabled))+'</div>'+
      '<div class="obLegal">'+small('terms','Terms')+small('privacy','Privacy')+'</div>'
     footer=btn('trial',busy?'Please wait…':free?'Continue for free':!price?'Load annual price':preview?'Preview annual plan':'Subscribe for '+esc(price)+' / year','obMain',disabled)
     if(!price&&!free&&!busy&&!storeError)queueMicrotask(()=>sendStore('load'))
    }
    break
   case 'ready':{
    const name=state.firstName.trim()
    body=art+head(name?'Welcome, <i>'+esc(name)+'.</i>':'You’re ready to begin.',state.guide==='guided'?personalize():'Your collection starts with one card.')+
     (meaningful()&&state.batchInterest?note('Batch mode is selected for your first scan. You can switch it off.'):'')+
     note(cloud?'Photos auto-save privately to cloud storage while you scan.':'Practice scans stay in memory until you reload.')+
     (variant==='C'&&!trialPassed?note('Before you save, you can try the free trial preview. No payment is needed.'):'')
    footer=btn('scan',glyph('scan')+(meaningful()&&state.batchInterest?'Scan my first batch':'Scan my first card'))+small('done','Go to Home')
    break
   }
   case 'discovery':
    topLeft='<span></span>';topRight=small('dismiss','Skip')
    body=mark+head('How did you discover Fold &amp; Keep?')+list('source',sources)+note('Optional preview question. Your answer isn’t stored or sent.')
    footer=btn('dismiss','Done')
    break
  }
  if(options.openAccount){
   const order=steps()
   const count=order.indexOf('account')+1
   const index=order.indexOf(current)
   middle='<div class="obDots" role="progressbar" aria-label="Onboarding" aria-valuemin="1" aria-valuemax="'+count+'" aria-valuenow="'+(index+1)+'" aria-valuetext="Step '+(index+1)+' of '+count+'">'+
    order.slice(0,count).map((_,i)=>'<span'+(i===index?' aria-current="step"':'')+'></span>').join('')+'</div>'
   topRight='<span></span>'
   if(current==='welcome'){
    topRight=small('createAccount','Create account')
    body+=note('Save handwritten cards and children’s artwork in one private collection.')
    footer=btn('next','Get started '+glyph('next'))+small('skip','Already have an account? Sign in')
   }
   if(current==='name'&&!state.firstName.trim())footer=btn('next','Continue','obMain','disabled')
  }
  if(root.dataset.step!==current)options.onStep?.(current)
  root.dataset.step=current
  root.innerHTML='<div class="obSheet"><div class="obTop">'+topLeft+middle+topRight+'</div><div class="obPage" tabindex="-1">'+body+'</div><div class="obBottom">'+footer+'</div></div>'
  root.querySelector('.obPage').focus({preventScroll:true})
 }
 function names(){
  return (options.openAccount?state.recipients.includes('children'):state.childrenEnabled)?state.children.map(n=>n.trim().replace(/\s+/g,' ')).filter(Boolean):[]
 }
 function validate(){
  const children=names().map(n=>n.normalize('NFC').toLowerCase())
  const message=children.some(n=>['my albums','all albums'].includes(n))?'Please choose a name other than My albums or All albums.':
   new Set(children).size!==children.length?'Use a different nickname for each child.':''
  root.querySelector('.obError').textContent=message
  if(message)root.querySelector('.obError').scrollIntoView({block:'nearest'})
  return !message
 }
 function commit(){
  const patch={guide:state.guide,variant,trialPreview:trialPassed}
  if(state.guide==='guided'){
   if(nameEdited)patch.firstName=state.firstName.trim()
   if(changedKids)patch.childrenEnabled=state.childrenEnabled
   patch.motivations=state.motivations
   patch.recipients=state.recipients
   patch.reminderInterests=sending()?state.reminderInterests:[]
   patch.batchInterest=meaningful()&&state.batchInterest
   patch.accent=state.accent
   set(patch)
   const kids=names()
   if(kids.length)window.createStarterAlbum?.(null,kids)
   for(const title of state.albums)window.createStarterAlbum?.(title,state.scope?kids:[])
  }else set({...patch,batchInterest:false})
 }
 function dismissSurvey(){set({discovery:true});finish(options.done)}
 function refresh(action,scroll=true){
  const y=root.querySelector('.obPage').scrollTop
  render()
  root.querySelector('.obPage').scrollTop=y
  const el=[...root.querySelectorAll('[data-ob]')].find(el=>el.dataset.ob===action)
  el?.focus({preventScroll:true})
  if(scroll)el?.scrollIntoView({block:'nearest'})
 }
 root.oninput=e=>{
  if(e.target.id==='obPromo'){root.querySelector('#promoError').textContent='';return}
  if(e.target.id==='obFirstName'){
   state.firstName=e.target.value
   nameEdited=true
   if(options.openAccount)root.querySelector('[data-ob=next]').disabled=!state.firstName.trim()
  }
  else if(e.target.hasAttribute('data-child')){
   state.children[+e.target.dataset.child]=e.target.value
   root.querySelector('.obError').textContent=''
  }
 }
 root.onclick=e=>{
  const button=e.target.closest('button[data-ob]')
  if(!button||!root.contains(button))return
  const action=button.dataset.ob,[key,value]=action.split('/')
  switch(key){
   case 'back':return back()
   case 'createAccount':return variant==='B'?go('trial'):createAccount(true)
   case 'skip':return options.openAccount?options.skip():finish(options.skip)
   case 'skipIntro':return go('founder')
   case 'guided':case 'explore':
    state.guide=key
    if(key==='explore'){state.batchInterest=false;state.firstName=get().firstName||''}
    return next()
   case 'next':
    if(current==='whose'&&!options.openAccount&&!validate())return
    return next()
   case 'motivations':case 'recipients':case 'reminderInterests':case 'albums':{
    const arr=state[key]
    if(arr.includes(value))arr.splice(arr.indexOf(value),1)
    else if(value==='unsure')state[key]=['unsure']
    else state[key]=[...arr.filter(v=>v!=='unsure'),value]
    return refresh(action)
   }
   case 'quantity':
    state.quantity=value
    state.batchInterest=['some','many'].includes(value)
    refresh(action)
    root.querySelector('[data-ob=batch]')?.scrollIntoView({block:'nearest'})
    return
   case 'source':state.source=value;return refresh(action)
   case 'accent':state.accent=value;previewColor();return refresh(action)
   case 'batch':state.batchInterest=!state.batchInterest;return refresh(action)
   case 'scope':state.scope=!state.scope;return refresh(action)
   case 'kids':
    state.childrenEnabled=!state.childrenEnabled;changedKids=true
    refresh(action)
    root.querySelector('[data-child]')?.scrollIntoView({block:'nearest'})
    return
   case 'child':
    state.children.push('')
    refresh(action)
    root.querySelector('[data-child="'+(state.children.length-1)+'"]').focus()
    return
   case 'remove':state.children.splice(+value,1);return refresh('child')
   case 'switchExample':
    showDrawing=!showDrawing
    return render()
   case 'sample':
    if(options.openSample){
     sampleSeen=true
     render()
     return options.openSample(showDrawing)
    }
    if(!options.preview)return next()
    visible(false)
    return options.preview((backPressed)=>{
     if(!root.isConnected||!root.hidden)return
     visible(true)
     sampleSeen=true
     if(backPressed===true)render();else next()
    })
   case 'cancel':return finish(options.cancel)
   case 'usePromo':return openPromo()
   case 'closePromo':return closePromo()
   case 'apply':case 'restore':case 'terms':case 'privacy':return sendStore(key)
   case 'removePromo':
    promo=price=''
    offer='annual'
    return sendStore('load')
   case 'trial':
    if(hasStore){
     return sendStore(price||offer==='free'?'buy':'load')
    }
    trialPassed=true
    if(initial==='trial'){
     set({trialPreview:true})
     return finish(options.continue)
    }
    return next()
   case 'scan':case 'done':commit();return finish(options[key])
   case 'dismiss':return dismissSurvey()
  }
 }
 document.addEventListener('keydown',keys,true)
 active={root,back,close,restricted:!!options.replay||!!options.restricted,cancel:options.cancel}
 render()
 return close
}
window.Onboarding={
 start:options=>{if(!get().complete&&!options.replay||FoldAccess.admin())return mount(options)},
 paywall:options=>{if((!options.restricted&&get().pendingTrial&&!get().trialPreview&&get().variant==='C')||FoldAccess.admin())return mount(options,'trial')},
 revoke:()=>{if(active?.restricted){const {close,cancel}=active;close();cancel?.()}},
 discovery:done=>get().discovery?done?.():mount({done},'discovery'),
 back:()=>active?.back()??false,
}
})()
