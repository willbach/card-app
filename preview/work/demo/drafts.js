;(()=>{
const bridge=window.FoldDrafts
if(!bridge?.available())return
// Android owns device authentication and the endpoint. JavaScript sees only
// the draft API and uses bounded chunks in both directions.
const base='/api/drafts', random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
let seq=0,chain=Promise.resolve(),receive
window.foldResult=(id,status)=>{if(id===seq&&receive)receive(status)}
const encode=bytes=>{
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
}
function request(method,path,data){
 const run=async()=>{
  if(path.startsWith('/api/benchmarks')&&(!benchAvailable()||document.hidden))
   throw Object.assign(Error('Not verified'),{status:403})
  const id=++seq
  if(!bridge.start(id,method,path))throw Error('Unavailable')
  if(data){
   const bytes=data instanceof Blob?new Uint8Array(await data.arrayBuffer()):new TextEncoder().encode(JSON.stringify(data))
   for(let i=0;i<bytes.length;i+=98304)
    if(!bridge.append(id,encode(bytes.subarray(i,i+98304))))throw Error('Too large')
  }
  const status=await new Promise((ok,fail)=>{
   receive=ok
   if(!bridge.send(id))fail(Error('Unavailable'))
  })
  receive=null
  if(status<200||status>=300)throw Object.assign(Error('Draft request failed'),{status})
  if(method==='DELETE'||(method==='PUT'&&data instanceof Blob))return
  const parts=[]
  for(let part;(part=bridge.read(id));){
   const raw=atob(part),bytes=new Uint8Array(raw.length)
   for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
   parts.push(bytes)
  }
  if(path.includes('/images/'))return new Blob(parts,{type:'image/jpeg'})
  return JSON.parse(await new Blob(parts).text())
 }
 const result=chain.then(run)
 chain=result.catch(()=>{})
 return result
}
let connected=false,checking=false,index=[],notice='',loading=false
// Device-only, optional, independent of normal draft/library persistence.
// The bridge exposes only this fixed endpoint to the signed preview.
const benchPath='/api/benchmarks'
window.FoldAccess.initialize(request)
const benchAvailable=()=>FoldAccess.enrolled()&&!window.isDemo&&bridge.benchmarkAvailable?.()===true
let eligibility=null,benchBusy=false,benchProblem='',benchChange=null,checkingBench=false
const benchQueue=[]
let revision=0
document.addEventListener('foldAccess',()=>{
 revision++
 eligibility=null;benchChange=null;benchQueue.length=0;benchProblem=''
 clearTimeout(reconnectTimer);reconnectTimer=0
 if(benchAvailable()&&connected)checkBench()
 display()
})
let reconnectTimer=0,reconnectStep=0,permanentFailure=false
const waitingForTestCopy=()=>!!benchQueue.length||!!benchChange
function scheduleReconnect(){
 if(!waitingForTestCopy()||connected&&!benchProblem&&eligibility){
  clearTimeout(reconnectTimer);reconnectTimer=0;reconnectStep=0
  return
 }
 if(reconnectTimer||window.isDemo||document.hidden||permanentFailure)return
 const seconds=[3,8,20,45,90,180][Math.min(5,reconnectStep++)]
 reconnectTimer=setTimeout(()=>{
  reconnectTimer=0
  if(!waitingForTestCopy()||window.isDemo||document.hidden)return
  if(benchBusy||checkingBench||checking||loading)scheduleReconnect()
  else if(connected&&eligibility)checkBench()
  else check()
 },seconds*1000)
}
function problemCode(error){
 return error.status?' (HTTP '+error.status+')':error.status===0?' (connection lost)':''
}
function paintBench(){
 if(!benchAvailable())return
 const section=document.getElementById('splitBench')
 if(!section)return
 const toggle=section.querySelector('input'),status=section.querySelector('[role=status]')
 toggle.checked=benchChange?.action==='disable'?false:!!eligibility?.enabled
 toggle.disabled=!eligibility||!!benchChange
 section.querySelector('[data-purge]').disabled=!eligibility||!!benchChange
 section.querySelector('[data-bench-retry]').hidden=!benchProblem
 status.textContent=benchProblem||(benchChange?'Saving changes…':!eligibility?'Checking this device…':
  benchQueue.length?'Saving '+benchQueue.length+' temporary '+(benchQueue.length===1?'copy…':'copies…'):
  (eligibility.enabled?'On':'Off')+' · '+eligibility.count+' of 50 copies stored')
}
async function checkBench(){
 if(!benchAvailable()||!connected||checkingBench)return
 checkingBench=true
 try{
  const token=revision
  const access=await request('GET',benchPath)
  if(token!==revision||!benchAvailable())return
  eligibility=access
  if(benchChange&&benchChange.epoch!==eligibility.epoch){
   if(eligibility.lastChange===benchChange.change)benchChange=null
   else if(benchChange.action==='disable')benchChange.epoch=eligibility.epoch
   else{benchChange=null;throw Error('Settings changed')}
  }
  benchProblem='';permanentFailure=false
  runBench()
 }catch(e){permanentFailure=[401,403].includes(e.status);benchProblem='Cannot check temporary storage'+problemCode(e)+'. Retry when connected.'}
 finally{checkingBench=false;paintBench();display();scheduleReconnect()}
}
async function withoutJpegMetadata(jpeg){
 // Chromium can attach a fresh sRGB ICC profile. Strip all application
 // segments except the standard JFIF marker before signing the request.
 const bytes=new DataView(await jpeg.arrayBuffer())
 const segments=[jpeg.slice(0,2)]
 let pos=2
 while(pos+4<bytes.byteLength&&bytes.getUint8(pos)===255){
  const tag=bytes.getUint8(pos+1),size=bytes.getUint16(pos+2)
  if(tag===218)return new Blob([...segments,jpeg.slice(pos)],{type:'image/jpeg'})
  if(size<2)break
  if(tag!==254&&(tag<=224||tag>239))segments.push(jpeg.slice(pos,pos+2+size))
  pos+=2+size
 }
 throw Error('Unable to encode')
}
async function benchBytes(job){
 const file=await job.file
 if(!file)throw Error('Missing source')
 // Bake only the embedded EXIF orientation into the image. Keep the user's
 // quarter-turn and both quadrilaterals separate, with no EXIF or GPS tags.
 const photo=await createImageBitmap(file,{imageOrientation:'from-image'})
 const canvas=document.createElement('canvas'),width=canvas.width=photo.width,height=canvas.height=photo.height
 try{
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.drawImage(photo,0,0)
  photo.close()
  const fresh=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.97))
  if(!fresh)throw Error('Unable to encode')
  const header=new TextEncoder().encode(JSON.stringify({epoch:job.epoch,geometry:{...job.geometry,width,height}}))
  const length=new DataView(new ArrayBuffer(4))
  length.setUint32(0,header.length)
  const packet=new Blob([length.buffer,header,await withoutJpegMetadata(fresh)])
  if(packet.size>32*1024*1024)throw Error('Too large')
  return packet
 }finally{photo.close();canvas.width=canvas.height=0}
}
function benchmark({src,file,turn,pages,auto,format}){
 if(!benchAvailable()||!eligibility?.enabled||benchChange||document.hidden)return
 // Keep at most the newest 50 accepted sources while offline. File handles
 // stay in memory only. Do not send anything until enrollment is confirmed.
 if(benchQueue.length>=50)benchQueue.shift()
 const coordinates=pair=>pair.map(quad=>quad.map(({x,y})=>({x,y})))
 const geometry={schema:1,turn,format,pages:coordinates(pages),auto:auto?.pages?{
  method:auto.method,pages:coordinates(auto.pages)}:null}
 benchQueue.push({id:random(),geometry,epoch:eligibility?.epoch,
  file:file instanceof Blob?file:fetch(src).then(r=>r.blob()).catch(()=>null)})
 runBench();display();scheduleReconnect()
}
async function runBench(){
 if(benchBusy||!benchAvailable()||!connected||benchProblem||!eligibility)return
 benchBusy=true;paintBench()
 try{
  while(benchAvailable()&&!document.hidden&&(benchChange||benchQueue.length)){
   if(benchChange){
    eligibility=await request('PUT',benchPath,benchChange)
    benchChange=null
    continue
   }
   const job=benchQueue[0]
   job.epoch??=eligibility.epoch
   if(!eligibility.enabled||job.epoch!==eligibility.epoch){benchQueue.shift();continue}
   try{
    const packet=await benchBytes(job)
    if(job!==benchQueue[0])continue
    if(!benchAvailable()||document.hidden)break
    await request('PUT',benchPath+'/images/'+job.id,packet)
    if(job!==benchQueue[0])continue
    benchQueue.shift()
    eligibility=await request('GET',benchPath)
   }catch(error){
    if(job!==benchQueue[0])continue
    if(error.status===400||error.status===413||error.message==='Too large'){
     permanentFailure=true
     benchProblem=(error.status===400?'Test photo or page edges rejected':'Test photo exceeds the size limit')+problemCode(error)+'. Your card is unaffected. Retry or turn testing off.'
     break
    }
    throw error
   }
  }
 }catch(e){
  permanentFailure=[401,403].includes(e.status)
  const task=benchChange?'Change not confirmed':benchQueue.length?'Test photo pending':'Test photo saved, count unavailable'
  benchProblem=task+problemCode(e)+'. Retry before closing the app.'
 }finally{benchBusy=false;paintBench();display();scheduleReconnect()}
}
function changeBench(action){
 if(!benchAvailable()||!eligibility||benchChange)return
 benchQueue.length=0;benchProblem='';permanentFailure=false
 benchChange={action,epoch:eligibility.epoch,change:random()}
 if(!connected)benchProblem='Change not confirmed. Retry before closing the app.'
 paintBench();runBench();display();scheduleReconnect()
}
function mountBench(section){
 if(!benchAvailable()){section.remove();return}
 section.innerHTML='<h3>Inside-page scan testing</h3>'+
 '<label><input id="keepSpreads" type="checkbox" disabled>Keep full two-page photos</label>'+
 '<small>When you choose Use both pages, this preview saves the full photo and suggested and confirmed page edges in cloud storage to test the scanner. Photos can include handwriting. Location tags are removed.</small>'+
 '<p><small>Up to 50 copies for 30 days each. Turning this off stops new copies. Deleting test copies leaves your cards and drafts intact.</small></p>'+
 '<small role="status" aria-live="polite"></small><button class="btnlink" data-bench-retry hidden>Retry</button>'+
 '<button class="secondary" data-purge disabled>Delete test copies</button>'+
 '<div hidden data-ask><p>Delete all temporary test copies?</p><button class="secondary" data-cancel>Cancel</button><button class="primary" data-confirm>Delete all test copies</button></div>'
 section.querySelector('input').onchange=e=>changeBench(e.target.checked?'enable':'disable')
 const ask=section.querySelector('[data-ask]'),remove=section.querySelector('[data-purge]')
 remove.onclick=()=>{ask.hidden=false;remove.hidden=true}
 section.querySelector('[data-cancel]').onclick=()=>{ask.hidden=true;remove.hidden=false}
 section.querySelector('[data-confirm]').onclick=()=>{ask.hidden=true;remove.hidden=false;changeBench('purge')}
 section.querySelector('[data-bench-retry]').onclick=()=>check()
 if(!connected)benchProblem='Cloud storage unavailable. Retry when connected.'
 paintBench()
 if(connected&&!benchBusy&&!benchProblem)checkBench()
}

const open=new Set(), hydrated=new Map()
const catalogId='pixel_album_library_v1'
// A back added to a completed card is a separate, single-photo document.
// A partial batch can then advance or be discarded without replacing the back.
const backs=new Map()
async function saveBack(card,url){
 if(window.isDemo||!card.cloudId)return
 const old=backs.get(card.cloudId)
 if(!old&&card.faceNames?.at(-1)==='Back')return
 const id='pixel_back_'+card.cloudId
 const doc=create({id,version:old?.version||0})
 try{
  const token=doc.snapshot({kind:'back',cloudId:card.cloudId,complete:true},{images:[url],completed:[]},true)
  const summary=doc.next.summary
  await doc.confirm(token)
  backs.set(card.cloudId,{id,version:doc.version,summary})
 }finally{
  clearTimeout(doc.delay);open.delete(doc);display()
 }
}
let catalog=null,dirtyAlbums=false,recheck=false,thankTimer
// A note overlay belongs to exactly one scan and position. Never replay a
// full card here: album and recipient changes are resolved independently.
const thankUpdates=new Map()
const thankFields=['sender','senders','gift','reminder','thank','thanked','thankNotes']
function thankPatch(card){
 const delta={}
 for(const key of thankFields)if(card[key]!==undefined)delta[key]=card[key]
 return JSON.parse(JSON.stringify(delta))
}
function saveThankYou(card){
 if(window.isDemo||!card?.cloudId||card.sent||!window.cards.includes(card))return
 thankUpdates.set(card.cloudId,thankPatch(card))
 dirtyAlbums=true
 clearTimeout(thankTimer)
 if(document.activeElement?.tagName==='TEXTAREA'){
  // Keep the user's text in memory immediately. A pause in typing, leaving
  // the editor or backgrounding the preview submits a single revision.
  thankTimer=setTimeout(flushAlbums,550)
 }else flushAlbums()
}
function restoreThankYou(card){
 const patch=thankUpdates.get(card.cloudId)
 if(!card.sent&&patch)Object.assign(card,thankPatch(patch))
}
function saveNickname(){
 if(window.isDemo)return
 dirtyAlbums=true
 clearTimeout(thankTimer)
 if(document.activeElement?.id==='fk-firstName')thankTimer=setTimeout(flushAlbums,550)
 else flushAlbums()
}
function saveAlbums(){
 if(window.isDemo)return
 dirtyAlbums=true
 flushAlbums()
}
function flushAlbums(){
 if(!dirtyAlbums||!catalog||window.isDemo||checking)return
 clearTimeout(thankTimer)
 const library=window.albumLibrary.snapshot()
 catalog.snapshot({kind:'albums',complete:true},{library,firstName:window.previewPreferences?.get().firstName,thankUpdates:[...thankUpdates],completed:[]},true)
 dirtyAlbums=false
}
// Each completed photo gets a distinct temporary placeholder. Fetch only
// when it becomes visible, never prefetch an entire multi-page library.
const images=new Map(),assets=new Map()
function reference(path,id,doc){
 const key=path+'/images/'+id
 let asset=assets.get(key)
 if(!asset){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="270" height="360"><rect width="100%" height="100%" fill="#f3e7d8"/><path d="M92 180h86m-43-43v86" stroke="#cfb095" stroke-width="2"/><circle cx="135" cy="180" r="32" fill="#faf2e7" stroke="#cfb095" stroke-width="2"/></svg>'
  const placeholder=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}))
  asset={key,placeholder}
  assets.set(key,asset);images.set(placeholder,asset)
 }
 const url=asset.url||asset.placeholder
 if(doc)doc.photos.set(url,{id,sent:true})
 return url
}
async function resolveImage(asset){
 if(asset.url)return asset.url
 if(!asset.loading){
  asset.loading=request('GET',asset.key).then(blob=>{
   asset.url=URL.createObjectURL(blob)
   return asset.url
  }).finally(()=>{asset.loading=null})
 }
 return asset.loading
}
const pendingImages=new Set()
function fill(img){
 const before=img.src,asset=images.get(before)
 if(!asset||window.isDemo||!img.isConnected)return
 resolveImage(asset).then(url=>{
  pendingImages.delete(img)
  if(img.isConnected&&img.src===before&&!window.isDemo)img.src=url
 }).catch(e=>{
  if(!img.isConnected||img.src!==before||window.isDemo)return
  pendingImages.add(img);failed(e);display()
 })
}
const visible=new IntersectionObserver(entries=>{
 for(const item of entries)if(item.isIntersecting){
  visible.unobserve(item.target);fill(item.target)
 }
})
function observe(img){if(images.has(img.src))visible.observe(img)}
new MutationObserver(records=>{
 for(const record of records){
  if(record.type==='attributes'){observe(record.target);continue}
  for(const node of record.addedNodes)if(node.nodeType===1){
   if(node.tagName==='IMG')observe(node)
   else node.querySelectorAll('img').forEach(observe)
  }
  for(const node of record.removedNodes)if(node.nodeType===1){
   if(node.tagName==='IMG')visible.unobserve(node)
   else node.querySelectorAll('img').forEach(img=>visible.unobserve(img))
  }
 }
}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src']})
async function readyToEdit(card,callback){
 const selected=card.images.slice()
 if(!selected.some(url=>images.has(url))){callback();return}
 const d=document.createElement('dialog')
 d.className='forgetScan'
 d.innerHTML='<h2>Loading photos…</h2><button data-do="cancel">Cancel</button>'
 d.lastElementChild.onclick=()=>d.close()
 d.onclose=()=>d.remove()
 document.body.append(d);d.showModal()
 try{
  const urls=await Promise.all(selected.map(url=>images.has(url)?resolveImage(images.get(url)):url))
  if(!d.open||window.isDemo||!window.cards.includes(card))return
  card.images=urls;d.close();callback()
 }catch(e){if(d.open)d.querySelector('h2').textContent='Couldn’t load photos. Try again.'}
}
function completedCards(row,manifest,doc){
 const state=manifest.payload
 if(!Array.isArray(state.completed))throw Error('Missing completed cards')
 return state.completed.map((c,index)=>{
  if(!Array.isArray(c.images)||!c.images.length)throw Error('Invalid card')
  const images=c.images.map(photo=>{
   if(!photo?.$image||!manifest.imageIds.includes(photo.$image))throw Error('Incomplete card')
   return reference(base+'/'+row.id,photo.$image,doc)
  })
  return {...c,images,cloudId:row.id+'_'+index}
 })
}
function insertSaved(row,state){
 if(window.isDemo)return
 window.restoreScanAlbums(state,row.id)
 for(const card of [...state.completed].reverse()){
  restoreThankYou(card)
  if(window.cards.some(c=>c.cloudId===card.cloudId))continue
  const {id,...copy}=card
  const back=backs.get(card.cloudId)
  if(back&&copy.faceNames?.at(-1)!=='Back'){
   copy.images=[...copy.images,reference(base+'/'+back.id,back.summary.photo)]
   copy.faceNames=[...copy.faceNames,'Back']
  }
  window.addCard(copy,true)
 }
 hydrated.set(row.id,row.version)
}
async function hydrate(row){
 if(hydrated.get(row.id)===row.version||[...open].some(doc=>doc.id===row.id))return
 const manifest=await request('GET',base+'/'+row.id)
 if(window.isDemo){recheck=true;return}
 if(manifest.version!==row.version)throw Object.assign(Error('Changed'),{status:409})
 if([...open].some(doc=>doc.id===row.id))return
 const completed=completedCards(row,manifest)
 const ids=new Set(completed.flatMap(c=>c.albums||(c.album?[c.album]:[])))
 const albumRecords=(manifest.payload.albumRecords||[]).filter(info=>ids.has(info.id))
 insertSaved(row,{completed,albumRecords})
}
function refresh(){
 if(window.isDemo)return
 window.refreshRecoveredCollection?.()
}
function status(){
 const docs=[...open]
 if(checking)return 'Loading your collection…'
 if(!connected)return notice||'Offline · Progress stays in this session'
 if(loading)return 'Checking saved scans…'
 if(notice)return notice
 if(docs.some(d=>d.error))return 'Changes pending'
 if(dirtyAlbums||docs.some(d=>d.busy||d.next))return 'Saving scan progress… Keep this preview open.'
 return docs.some(d=>d.version)?'Saved to cloud storage':'Cloud storage connected'
}
const failed=error=>{
 if([401,403].includes(error.status)){connected=false;notice='Device not registered · This session only'}
 else if(error.status===409)notice='Scan changed elsewhere. Reopen to review.'
 else if(error.status===413||error.message==='Too large')notice='Photo too large for recovery'
 else notice='Cloud storage unavailable'
}
const retry=()=>check()
function display(){
 if(window.isDemo)return
 const benchmarkRetry=!!benchProblem&&waitingForTestCopy()
 const testStatus=benchQueue.length?(!connected||benchProblem?'Test photo pending':'Saving test photo…'):''
 const retryable=!!notice||[...open].some(d=>d.error)||benchmarkRetry
 for(const el of document.querySelectorAll('[data-cloud-status]')){
  const message=benchmarkRetry&&!notice?benchProblem:status()
  el.textContent=(testStatus&&(!benchmarkRetry||notice)?
   testStatus+(notice?' · '+notice:' · Keep app open'):message)+(retryable?' · Retry':'')
  el.disabled=!retryable||checking
 }
 const home=document.getElementById('cloudRecovery')
 if(home){
  const badge=home.querySelector('[data-cloud-status]')
  badge.hidden=!checking&&!loading&&!retryable&&connected&&!waitingForTestCopy()
  if(badge.hidden)badge.textContent=''
 }
 const list=document.getElementById('cloudRows')
 if(!list)return
 list.replaceChildren()
 const rows=index.filter(row=>![...open].some(doc=>doc.id===row.id))
 const first=document.getElementById('firstScan')
 if(first&&rows.length)first.lastChild.textContent='Scan another card'
 home.hidden=!rows.length&&home.querySelector('[data-cloud-status]').hidden
 if(!rows.length)return
 const title=document.createElement('h2')
 title.textContent='Unfinished scans'
 list.append(title)
 for(const row of rows){
  const box=document.createElement('div')
  box.className='pendingRow'
  box.innerHTML='<button data-resume-scan><span><strong></strong><small></small><b>Resume →</b></span></button><button data-discard-scan>Discard</button>'
  box.querySelector('strong').textContent=row.summary.title
  const stamp=new Date(row.updatedAt)
  const time=stamp.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
  box.querySelector('small').textContent=row.summary.status+' · '+(stamp.toDateString()===new Date().toDateString()?time:stamp.toLocaleDateString([],{month:'short',day:'numeric'}))
  const resume=box.firstElementChild,discard=box.lastElementChild
  discard.disabled=resume.disabled=loading||checking
  resume.onclick=()=>load(row)
  discard.onclick=()=>{
   const d=document.createElement('dialog')
   d.className='forgetScan'
   d.innerHTML='<h2>Discard unfinished scan?</h2><p></p><button data-do="cancel">Keep progress</button><button data-forget>Discard</button>'
   d.querySelector('p').textContent=row.summary.saved?'Only unfinished pages will be removed. Saved cards stay in your collection.':'This removes unfinished photos and details.'
   d.querySelector('[data-do=cancel]').onclick=()=>d.close()
   d.querySelector('[data-forget]').onclick=()=>{d.close();load(row,true)}
   d.onclose=()=>d.remove()
   document.body.append(d);d.showModal()
  }
  list.append(box)
 }
}
function badge(){
 const el=document.createElement('button')
 el.type='button';el.dataset.cloudStatus='';el.onclick=retry;el.textContent=status()
 el.setAttribute('aria-live','polite');queueMicrotask(display)
 return el
}
let accessCheck
function check(){
 if(!checking&&!window.isDemo)accessCheck=checkAccess()
 return accessCheck
}
async function checkAccess(){
 checking=true;display()
 try{
  const result=await request('GET',base)
  if(window.isDemo){recheck=true;return}
  for(const row of result.drafts){
   const {kind,cloudId,photo}=row.summary||{}
   if(kind==='back'&&cloudId&&row.id==='pixel_back_'+cloudId&&photo&&(backs.get(cloudId)?.version||0)<=row.version)backs.set(cloudId,row)
  }
  const rows=result.drafts.filter(row=>row.summary?.pixel===1&&row.id!==catalogId&&row.summary.kind!=='back')
  index=rows.filter(row=>!row.summary.complete)
  connected=true;notice=''
  checkBench()
  const catalogRow=result.drafts.find(row=>row.id===catalogId)
  if(!catalog){
   if(catalogRow){
    const manifest=await request('GET',base+'/'+catalogId)
    if(window.isDemo){recheck=true;return}
    if(manifest.version!==catalogRow.version||manifest.payload.library?.schema!==1)throw Error('Invalid albums')
    window.previewPreferences?.restoreNickname(manifest.payload.firstName)
    window.albumLibrary.restore(manifest.payload.library)
    for(const [key,patch] of manifest.payload.thankUpdates||[]){
     if(!thankUpdates.has(key))thankUpdates.set(key,thankPatch(patch))
    }
   }
   catalog=create({id:catalogId,version:catalogRow?.version||0})
  }
  for(const doc of open)if(doc.next){doc.error=false;write(doc)}
  let changed=false
  for(const row of rows){
   if(window.isDemo){recheck=true;break}
   if(!row.summary.complete&&!row.summary.saved)continue
   if(hydrated.get(row.id)===row.version||[...open].some(doc=>doc.id===row.id))continue
   try{
    await hydrate(row)
    if(!changed&&!window.isDemo){changed=true;refresh()}
   }catch(e){failed(e);if(!connected)break}
  }
  if(changed||catalogRow)refresh()
  for(const img of pendingImages){pendingImages.delete(img);fill(img)}
 }catch(e){connected=false;failed(e)}
 finally{checking=false;flushAlbums();display();scheduleReconnect()}
}
async function jpeg(blob){
 if(blob.type==='image/jpeg')return blob
 const bitmap=await createImageBitmap(blob)
 const canvas=document.createElement('canvas')
 canvas.width=bitmap.width;canvas.height=bitmap.height
 try{
  canvas.getContext('2d').drawImage(bitmap,0,0)
  return await new Promise((ok,no)=>canvas.toBlob(b=>b?ok(b):no(Error('Photo unavailable')),'image/jpeg',.965))
 }finally{bitmap.close();canvas.width=canvas.height=0}
}
function create(meta={}){
 const doc={id:meta.id||random(),version:meta.version||0,photos:new Map(),next:null,error:false,busy:false}
 doc.snapshot=(summary,data,urgent=false)=>{
  const refs=new Map()
  const imageArrays=new Set([data.images,...(data.queue||[]).map(c=>c.images),...data.completed.map(c=>c.images)])
  const payload=JSON.parse(JSON.stringify(data,function(key,value){
   if(typeof value==='string'&&value.startsWith('blob:')&&(key==='url'||key==='src'||imageArrays.has(this))){
    let photo=doc.photos.get(value)
    if(!photo){
     photo={id:random(),bytes:fetch(value).then(r=>r.blob()).catch(()=>null)}
     doc.photos.set(value,photo)
    }
    refs.set(photo.id,photo)
    return {uri:null,$image:photo.id}
   }
   return value
  }))
  const fingerprint=JSON.stringify(payload)
  if(doc.last===fingerprint){if(urgent&&doc.next)write(doc);return doc.latest}
  doc.last=fingerprint
  payload.writeId=doc.latest=random()
  if(summary.kind==='back')summary.photo=payload.images[0].$image
  doc.next={summary:{pixel:1,...summary},payload,refs}
  open.add(doc);display()
  clearTimeout(doc.delay)
  doc.delay=setTimeout(()=>write(doc),urgent?0:340)
  return doc.latest
 }
 // Join a running writer. An acknowledgment for an earlier revision cannot
 // satisfy Save & exit, even when a photo upload was already in progress.
 doc.confirm=async token=>{
  if(!token)throw Error('Missing checkpoint')
  clearTimeout(doc.delay)
  if(!connected||checking||doc.error)await check()
  if(!connected)throw Error('Offline')
  if(doc.busy)await doc.writing
  else if(doc.next)await write(doc)
  if(doc.error||doc.next||doc.ack!==doc.latest||doc.ack!==token)throw Error('Save not confirmed')
  if(![...open].some(d=>d.error)){notice='';display()}
 }
 doc.remove=()=>{
  clearTimeout(doc.delay)
  doc.next={remove:true};open.add(doc);write(doc)
 }
 return doc
}
function write(doc){
 if(doc.busy)return doc.writing
 if(!connected||!doc.next)return
 clearTimeout(doc.delay)
 doc.writing=drain(doc)
 return doc.writing
}
async function drain(doc){
 doc.busy=true;doc.error=false;display()
 const path=base+'/'+doc.id
 try{
  while(doc.next){
   const job=doc.next
   if(doc.uncertain){
    let current
    try{current=await request('GET',path)}catch(e){if(e.status!==404)throw e}
    if(current&&current.payload.writeId===doc.uncertain){
     doc.version=current.version
     doc.ack=doc.uncertain
     if(!job.remove&&job.payload.writeId===doc.ack){
      doc.uncertain=null
      if(doc.next===job)doc.next=null
      continue
     }
    }
    doc.uncertain=null
   }
   if(job.remove){
    try{await request('DELETE',path+'?version='+doc.version)}catch(e){if(e.status!==404)throw e}
    index=index.filter(row=>row.id!==doc.id)
    doc.next=null;open.delete(doc);break
   }
   for(const [id,p] of job.refs){
    if(job!==doc.next)break
    if(p.sent)continue
    const raw=await p.bytes
    if(!raw)throw Error('Photo unavailable')
    const bytes=await jpeg(raw)
    await request('PUT',path+'/images/'+id,bytes)
    p.sent=true
   }
   if(job!==doc.next)continue
   doc.uncertain=job.payload.writeId
   const response=await request('PUT',path,{version:doc.version,summary:job.summary,payload:job.payload,imageIds:[...job.refs.keys()]})
   if(response.id!==doc.id||response.version!==doc.version+1||response.payload?.writeId!==job.payload.writeId)throw Error('Unconfirmed revision')
   doc.ack=job.payload.writeId
   doc.version=response.version;doc.uncertain=null
   if(job===doc.next)doc.next=null
   for(const [url,p] of doc.photos){
    if(!job.refs.has(p.id)&&!doc.next?.refs?.has(p.id))doc.photos.delete(url)
    else if(p.sent)p.bytes=null
   }
   if(!doc.next&&job.summary.complete)doc.photos.clear()
  }
 }catch(e){doc.error=true;failed(e)}
 finally{doc.busy=false;display()}
}
async function load(row,discard=false){
 if(loading||checking||window.isDemo)return
 loading=true;notice='';display()
 const origin=document.getElementById('cloudRows')
 const doc=create(row),path=base+'/'+row.id
 const urls=new Map()
 try{
  if(discard&&!row.summary.saved){doc.remove();return}
  const manifest=await request('GET',path)
  if(manifest.version!==row.version)throw Object.assign(Error('Changed'),{status:409})
  const data=manifest.payload
  if(discard){
   const saved=data.completed
   const touched=new Set(saved.flatMap(c=>c.albums||(c.album?[c.album]:[])))
   const albumRecords=(data.albumRecords||[]).filter(album=>touched.has(album.id))
   const refs=new Set(saved.flatMap(c=>c.images.map(photo=>photo.$image)))
   await request('PUT',path,{version:row.version,summary:{...row.summary,complete:true,status:saved.length+' saved'},payload:{completed:saved,albumRecords},imageIds:[...refs]})
   await check();return
  }
  const completed=completedCards(row,manifest,doc)
  const savedIds=new Set(data.completed.flatMap(c=>c.images.map(photo=>photo.$image)))
  for(const id of manifest.imageIds){
   if(savedIds.has(id))continue
   const blob=await request('GET',path+'/images/'+id)
   const url=URL.createObjectURL(blob)
   urls.set(id,url);doc.photos.set(url,{id,sent:true})
  }
  if(window.isDemo||!origin?.isConnected)throw Error('Cancelled')
  const state=JSON.parse(JSON.stringify({...data,completed:[]}),(k,v)=>v?.$image?urls.get(v.$image):v)
  state.completed=completed
  insertSaved(row,state)
  open.add(doc)
  window.route('scan',{cloud:{doc,state}})
 }catch(e){
  for(const url of urls.values())URL.revokeObjectURL(url)
  open.delete(doc);if(e.message!=='Cancelled')failed(e)
 }finally{loading=false;display()}
}
function home(){
 if(window.isDemo)return
 const area=document.createElement('section')
 area.id='cloudRecovery'
 area.append(badge())
 const rows=document.createElement('div')
 rows.id='cloudRows';area.append(rows)
 document.getElementById('branding').after(area)
 display()
}
function resumeLibrary(){
 if(window.isDemo)return
 if(recheck){recheck=false;check()}
 runBench();scheduleReconnect();flushAlbums()
}
window.DraftCloud={benchmark,mountBench,benchPending:()=>benchAvailable()&&!eligibility&&!benchChange,benchEnabled:()=>benchAvailable()&&!!eligibility?.enabled&&!benchChange,create,home,badge,status,saveAlbums,saveNickname,saveBack,saveThankYou,flushAlbums,readyToEdit,resumeLibrary}
window.addEventListener('pagehide',flushAlbums)
document.addEventListener('visibilitychange',()=>{if(document.hidden)flushAlbums();else scheduleReconnect()})
window.addEventListener('online',()=>{if(!loading)check()})
window.addEventListener('DOMContentLoaded',check)
})()
