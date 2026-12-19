;(()=>{
// Roles live only in memory. Device enrollment for saving photos never grants
// access to test tools. The Worker rechecks Clerk before each restricted API call.
const browser=window.FoldAccountBrowser
let send=null,validUntil=0,expires=0,registered=false,timer,hardExpiry,checking=null,serial=0
let challenge='',deadline=0,message='',busy=false,initial=false
const path='/api/account'
const available=()=>!!browser&&!!send
const admin=()=>!!validUntil&&Date.now()<validUntil&&Date.now()<expires&&navigator.onLine!==false
const enrolled=()=>admin()&&registered
const notify=()=>{
 document.dispatchEvent(new Event('foldAccess'))
 if(!admin()){
  if(window.isDemo)window.exitDemo()
  window.Onboarding?.revoke?.()
  for(const node of document.querySelectorAll('#firstDemo,[data-demo-albums]'))node.remove()
 }
 paint()
}
const clear=()=>{
 clearTimeout(hardExpiry)
 clearTimeout(timer)
 const changed=!!validUntil
 validUntil=expires=0;registered=false
 if(changed)notify()
}
function paint(){
 const el=document.getElementById('accountAccess')
 if(!el||window.isDemo)return
 const about=el.closest('details')
 about.hidden=!available()
 if(!available())return
 const version=browser.version?.()
 about.querySelector('summary span').textContent=version?'v'+version:''
 const pending=!!challenge&&Date.now()<deadline
 const signed=admin()
 if(signed||pending)about.open=true
 el.innerHTML='<div role="status" aria-live="polite"></div>'+
 (pending?'<strong style="letter-spacing:.15em"></strong><button class="secondary" data-login="open">Continue in browser</button><button class="btnlink" data-login="cancel">Cancel sign-in</button>':
  '<button class="row" data-login="'+(signed?'logout':'start')+'">'+(signed?'Sign out on this device':'Administrator sign-in')+'</button>')+
 '<small>Signing in does not move your cards between devices.</small>'
 el.querySelector('[role=status]').textContent=message||(pending?'Check that this code matches in your browser. The link lasts five minutes.':signed?'Signed in · Administrator':'Administrator access only. No sign-in is needed to use your collection.')
 if(pending)el.querySelector('strong').textContent=challenge.slice(-6).toUpperCase()
 for(const b of el.querySelectorAll('button')){
  b.disabled=busy
  b.onclick=()=>handle(b.dataset.login)
 }
}
function schedule(){
 clearTimeout(timer)
 if(document.hidden)return
 if(challenge){
  if(Date.now()>=deadline){challenge='';message='Sign-in link expired. Please start again.';paint();return}
  timer=setTimeout(()=>check(),Math.min(8000,deadline-Date.now()+10))
 }else if(admin())timer=setTimeout(()=>check(),Math.max(1,Math.min(45000,expires-Date.now()+1)))
}
async function check(){
 if(!available()||busy||document.hidden)return false
 if(checking)return checking
 const id=serial
 checking=(async()=>{
  try{
   const status=await send('GET',path)
   if(id!==serial)return false
   const formerly=!!validUntil
   if(status?.admin===true&&Number.isSafeInteger(status.expires)&&Date.now()<status.expires){
    expires=status.expires;validUntil=Math.min(expires,Date.now()+60000)
    // A long-running photo transfer in the bridge queue cannot extend access.
    clearTimeout(hardExpiry)
    hardExpiry=setTimeout(clear,Math.max(1,validUntil-Date.now()))
    registered=status.enrolled===true;message='';challenge=''
    if(!formerly)notify()
   }else{
    clear()
    if(formerly)message='Sign in again to verify this account.'
   }
  }catch{
   if(id===serial){clear();message='Could not verify your account. Check your connection.'}
  }finally{
   if(id===serial){checking=null;schedule();paint()}
  }
  return id===serial&&admin()
 })()
 return checking
}
async function handle(action){
 if(busy||!available())return
 if(action==='open'){
  if(!challenge||Date.now()>=deadline)return schedule()
  browser.open(challenge)
  return
 }
 const id=++serial
 checking=null;busy=true;message='';challenge=''
 clear();paint()
 try{
  if(action==='start'){
   const data=await send('PUT',path,{action:'start'})
   if(!/^[a-f0-9]{64}$/.test(data.challenge)||!Number.isSafeInteger(data.expires))throw Error()
   challenge=data.challenge;deadline=data.expires
  }else{
   await send('DELETE',path)
   message=action==='logout'?'Signed out on this device.':'Sign-in cancelled.'
  }
 }catch{
  message=action==='start'?'Could not start sign-in. Please try again.':'Could not confirm sign-out. Reconnect and try again.'
 }finally{if(serial===id){busy=false;schedule();paint()}}
}
function initialize(request){
 if(initial||!browser)return
 initial=true;send=request
 document.addEventListener('DOMContentLoaded',check)
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden){clearTimeout(timer);return}
  const refresh=!!validUntil||!!challenge
  if(validUntil&&!admin())clear()
  if(refresh)check()
 })
 window.addEventListener('offline',()=>{clear();message='Offline. Please reconnect to verify your account.';paint()})
 window.addEventListener('online',check)
}
Object.defineProperty(window,'FoldAccess',{value:Object.freeze({admin,enrolled,paint,check,
 authorize:async run=>{if(admin()&&await check()&&admin())run()},
 initialize})})
})()
