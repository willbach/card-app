const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),crypto=require('node:crypto'),path=require('path')
const origin=process.argv[2]||'http://127.0.0.1:8734/'
const {publicKey,privateKey}=crypto.generateKeyPairSync('ec',{namedCurve:'P-256'})
const pub=publicKey.export({format:'der',type:'spki'})
const hash=data=>crypto.createHash('sha256').update(data).digest('hex')
;(async()=>{
let b=await chromium.launch({channel:'chrome'})
process.chdir(path.resolve(__dirname,'../../card-app/api'))
const {localPixel}=await import('../../card-app/api/tests/pixel-local.mjs')
const mf=await localPixel(hash(pub))
try{
const url=(await mf.ready).origin
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true,deviceScaleFactor:2,isMobile:true})
 await p.addInitScript(()=>localStorage.setItem('fold.keep.setup.1',JSON.stringify({complete:true,discovery:true,variant:'B',childrenEnabled:true})))
const errors=[]
let offline=false,dirty=0,photos=0,hold=false,pending,failOne=false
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
 const res=await fetch(url+endpoint,opts)
 const data=Buffer.from(await res.arrayBuffer())
 if(method==='PUT'&&!endpoint.includes('/images/')){dirty++; const {payload}=JSON.parse(body);console.log(dirty,payload.stage,payload.nameValue,payload.turns)}
 if(res.status>=300)console.log(method,res.status,data.toString().slice(0,70))
 const output=[]
 for(let i=0;i<data.length;i+=98304)output.push(data.subarray(i,i+98304).toString('base64'))
 return [res.status,output]
})
await p.addInitScript(()=>{
 let verb,path,parts=[],result=[]
 window.FoldDrafts={available:()=>true,start:(i,m,e)=>{verb=m;path=e;parts=[];return true},append:(i,b)=>{parts.push(b);return true},send:i=>{sendDraft(verb,path,parts).then(([code,chunks])=>{result=chunks;window.foldResult(i,code)});return true},read:()=>result.shift()||''}
})
const tap=s=>p.locator(s).first().click(),act=n=>tap('[data-do='+n+']')
const shot=async n=>{await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:path.resolve(__dirname,'../../outputs/Fold-and-Keep-'+n+'.png')})}
const pick=async image=>{const [f]=await Promise.all([p.waitForEvent('filechooser'),act('file')]);await f.setFiles(path.resolve(__dirname,image))}
const take=async image=>{await pick(image);await act('use')}
const first=()=>take('../demo/sophie.jpg')
const last=()=>take('../demo/note-sophie.jpg')
const start=async(mode,format='postcard')=>{
 await tap('#add')
 if(mode){await act('batch');if(mode===2)await act('defer')}
 await act(format);await act('start')
}
const settle=async()=>{
 await p.waitForTimeout(500)
 await p.waitForFunction(()=>window.DraftCloud.status().includes('Saved to cloud storage'))
}
const restart=async()=>{await settle();await p.reload();await p.waitForSelector('#cloudRows [data-resume-scan]')}
const load=()=>tap('#cloudRows [data-resume-scan]')
const next=()=>tap('.savebar button')
const verify=async()=>p.evaluate(()=>Promise.all(cards.flatMap(c=>c.images).map(url=>{let img=new Image();img.src=url;return img.decode()})))
await p.goto(origin)
await p.waitForFunction(()=>DraftCloud.status().includes('connected'))

const cold=async()=>{
 await settle()
 photos=0
 await p.reload()
 await p.waitForFunction(()=>['connected','Saved to'].some(s=>DraftCloud.status().includes(s)))
}
const cardCount=async n=>assert.equal(await p.evaluate(()=>cards.length),n)
const clean=async()=>{
 await p.waitForTimeout(300)
 assert.equal(await p.locator('#cloudRecovery:visible [data-cloud-status]:visible').count(),0)
 assert.equal(await p.locator('#cloudRows').getByText(/Restore/).count(),0)
}

const recipient=async value=>{await p.waitForSelector('select#fk-recipient');assert.equal(await p.inputValue('#fk-recipient'),value)}
const setRecipient=async i=>{await p.selectOption('#fk-recipient','child:'+i);await recipient('child:'+i)}
const sender=async(name,title)=>{await p.fill('#fk-senders input',name);await p.fill('#fk-title',title)}
const pauseAndCold=async()=>{
 await tap('.pauseEditor');await p.waitForSelector('#scanToast')
 await cold();await load();await p.waitForSelector('#fk-recipient')
}
const show=async(title,n,name)=>{
 const card=await p.evaluate(title=>cards.find(c=>c.title===title),title)
 assert(card)
 assert.equal(card.recipientChild,n)
 assert.equal(card.otherPerson,name)
 assert.equal(card.sent,false)
}
const createChild=async(name,index)=>{
 const prior=await p.inputValue('#fk-recipient')
 await p.selectOption('#fk-recipient','add-child')
 assert.equal(await p.inputValue('#fk-recipient'),prior)
 assert.equal(await p.innerText('#childTitle'),'Add a child')
 await p.fill('#childName',name);await tap('dialog[open] [type=submit]')
 await recipient('child:'+index)
}
await start(0);await first();await last();await act('organize')
await recipient('me')
await sender('Mum','A first birthday')
await createChild('Olivia',0)
await pauseAndCold();await recipient('child:0')
await next();await act('save');await cold();await cardCount(1)
await show('A first birthday',0,'Olivia')
await tap('.homeEdit');await recipient('child:0');await createChild('Léo',1);await next();await cold()
assert.deepEqual(await p.evaluate(()=>albumLibrary.snapshot().children),['Olivia','Léo'])
await show('A first birthday',1,'Léo')
await tap('.homeEdit');await recipient('child:1');await setRecipient(0);await next();await cold()
await show('A first birthday',0,'Olivia')
console.log('After-save recipient reassignment cold pass')
console.log('Single draft then completed recipient pass')
await start(1);await first();await last();await act('organize')
await sender('Grandma','A little sunshine');await setRecipient(1);await next();await act('save')
await act('photo');await act('start');await first();await last();await act('organize')
await recipient('me');await sender('Emma','An invitation');await setRecipient(0)
await pauseAndCold();await recipient('child:0');await cardCount(2)
await show('A little sunshine',1,'Léo')
await next();await act('save');await act('finishBatch');await cold()
await cardCount(3);await show('An invitation',0,'Olivia')
console.log('Immediate batch committed plus partial recipient pass')
await start(2);await first();await last();await act('save')
await act('invitation');await act('start');await first();await last();await act('save')
await act('finishBatch');await recipient('me');await sender('Dad','Birthday wishes')
await setRecipient(0);await next();await recipient('me')
await sender('Aunt Joy','A party');await createChild('Clara',2);await setRecipient(1)
await pauseAndCold();await recipient('child:1')
await tap('#fk-cancel');await recipient('child:0')
await next();await recipient('child:1')
await next();await cold();await cardCount(5)
await show('Birthday wishes',0,'Olivia')
await show('A party',1,'Léo')
console.log('Deferred batch two recipients and cold resume pass')
await start(0);await first();await last();await act('organize');await recipient('me')
await sender('Ava','For me');await next();await act('save');await cold();await cardCount(6)
assert.equal(await p.evaluate(()=>cards.find(c=>c.title==='For me').otherPerson),'')
await tap('.homeEdit');await recipient('me');await tap('#fk-cancel')
console.log('Default Me pass')
await start(0);await first();await last();await act('organize')
await sender('Mum','A card I sent');await tap('[data-seg="1"]')
await p.fill('#fk-otherPerson','A family friend')
await next();await act('save');await cold()
assert.equal(await p.evaluate(()=>cards.find(c=>c.title==='A card I sent').sender),'A family friend')
assert.equal(await p.evaluate(()=>cards.find(c=>c.title==='A card I sent').sent),true)
console.log('Sent free-text preserved')
await p.evaluate(()=>route('albums'))
await tap('[data-family-filter="1"]');await tap('[data-family-rename]')
await p.fill('#childName','León');await tap('dialog[open] [type=submit]')
await cold()
await show('A party',1,'León')
await p.evaluate(()=>route('albums'))
await tap('[data-family-filter="1"]');await tap('[data-family-rename]');await tap('[data-remove-child]')
await tap('[data-delete-child]')
await tap('[data-family-new]');await p.fill('#childName','León');await tap('dialog[open] [type=submit]')
await cold()
await p.evaluate(()=>route('details',cards.find(c=>c.title==='A party')))
await recipient('')
assert.match(await p.innerText('#fk-retained'),/León/)
console.log('Renamed child and recreated same-name section did not reassign existing saved recipient')
assert.deepEqual(errors,[])
}finally{await b.close();await mf.dispose()}
})()
