;(()=>{
// Never put scan, photo, free text, family or survey data in device preferences.
const key='fold.keep.setup.1'
const native=window.FoldPreferences
const flags=['complete','trialPreview','reduceMotion','suggestions','childrenEnabled','discovery','pendingTrial']
const valid=values=>{
 const prefs={}
 if(values&&typeof values==='object'){
  for(const name of flags)if(typeof values[name]==='boolean')prefs[name]=values[name]
  if(['B','C'].includes(values.variant))prefs.variant=values.variant
  if(['rose','sage','espresso'].includes(values.accent))prefs.accent=values.accent
 }
 return prefs
}
let prefs={},nicknameChanged=false,trialActive=false
try{prefs=valid(JSON.parse(native?native.read():localStorage.getItem(key)))}catch{}
const random=()=>crypto.getRandomValues(new Uint8Array(1))[0]<128?'B':'C'
const persist=()=>{
 const json=JSON.stringify(valid(prefs))
 try{if(native)native.write(json);else localStorage.setItem(key,json)}catch{}
}
if(!prefs.variant){prefs.variant=random();persist()}
const clean=value=>typeof value==='string'?Array.from(value.trim()).slice(0,40).join(''):''
const set=change=>{
 const nickname='firstName' in change&&clean(change.firstName)!==(prefs.firstName||'')
 prefs={...prefs,...change}
 if('firstName' in change)prefs.firstName=clean(change.firstName)
 if(nickname&&!window.isDemo){
  nicknameChanged=true
  window.DraftCloud?.saveNickname()
 }
 persist()
 window.applyPreviewSettings?.()
}
function start(replay,choice){
 const variant=['B','C'].includes(choice)?choice:choice==='random'?random():prefs.variant
 const previous={variant:prefs.variant,trialPreview:!!prefs.trialPreview,pendingTrial:!!prefs.pendingTrial}
 const home=()=>window.route('home')
 if(window.isDemo)window.exitDemo()
 // Keep the installed tour assignment intact until a replay is completed.
 const finish=scan=>{
  set({complete:true,variant,pendingTrial:variant==='C'&&!prefs.trialPreview,discovery:false})
  if(scan)window.route('scan')
  else home()
 }
 window.Onboarding.start({
  variant,replay,
  skip:()=>{set({complete:true,...(replay?previous:{pendingTrial:false,discovery:true})});window.route(replay?'settings':'home')},
  preview:done=>window.setupSample(done),
  done:()=>finish(false),scan:()=>finish(true)
 })
}
function showTrial(accept=()=>{},cancel=()=>{}){
 if(trialActive)return
 trialActive=true
 window.Onboarding.paywall({
  restricted:!prefs.pendingTrial,
  continue:()=>{if(!trialActive)return;trialActive=false;set({trialPreview:true,pendingTrial:false});accept()},
  cancel:()=>{if(!trialActive)return;trialActive=false;cancel()}
 })
}
window.previewPreferences={
 get:()=>({...prefs}),set,
 restoreNickname:value=>{
  if(nicknameChanged||typeof value!=='string')return
  prefs.firstName=clean(value)
  for(const field of document.querySelectorAll('#fk-firstName,#obFirstName'))if(!field.value&&field!==document.activeElement)field.value=prefs.firstName
 },
 replay:variant=>FoldAccess.authorize(()=>start(true,variant)),
 paywall:()=>FoldAccess.authorize(()=>{
  const prior={trialPreview:!!prefs.trialPreview,pendingTrial:!!prefs.pendingTrial}
  showTrial(()=>{set(prior);window.route('settings')})
 }),
 takeBatchPreference:()=>{
  const selected=!!prefs.batchInterest
  prefs.batchInterest=false
  return selected
 },
 gate:save=>{
  if(window.isDemo||!prefs.pendingTrial||prefs.trialPreview||prefs.variant!=='C')return false
  showTrial(save)
  return true
 },
 boot:()=>{
  window.applyPreviewSettings?.()
  if(!prefs.complete)start(false)
 }
}
})()
