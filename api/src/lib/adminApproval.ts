// The Clerk publishable key is public. All authorization stays server-side.
// Consume the challenge from the fragment before loading third-party code.
// A short-lived tab-only entry also survives sign-in redirects.
export function approvalPage(nonce:string){
 return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Link this Pixel · Fold &amp; Keep</title>
<style>
*{box-sizing:border-box}body{margin:0;color:#3b261e;background:#fbf5ed;font:16px/1.5 system-ui,sans-serif}
main{width:min(100%,460px);margin:7vh auto;padding:16px;text-align:center}
h1,h2{font:500 36px/1.12 Georgia,serif;letter-spacing:-.03em}h2{font-size:27px}
i{color:#9e5259}p{color:#634b40}strong{font:600 28px/1.5 monospace;letter-spacing:.18em}
section{padding:18px;border:1px solid #e6d6c9;border-radius:20px;background:#fffdfa}
#signin{display:flex;justify-content:center;margin-top:18px}button:not(#signin *){font:600 16px system-ui;min-height:48px;border-radius:30px;border:0;background:#934953;color:#fff;padding:12px 20px;width:100%;margin-top:8px;cursor:pointer}
button#cancel,button#switch{background:transparent;color:#793a41}button:disabled{opacity:.55}
[hidden]{display:none!important}
</style>
<main>
<h1>Fold <i>&amp;</i> Keep</h1>
<section>
<h2 id="heading">Link this Pixel</h2>
<p id="status" role="status">Checking your sign-in…</p>
<div id="confirm" hidden>
<strong id="code"></strong>
<p>Only approve if this code matches the one on your Pixel. This gives that device access to administrator tools.</p>
<button id="approve">Approve this Pixel</button>
<button id="switch">Use a different account</button>
</div>
<button id="cancel">Cancel</button>
</section>
<div id="signin"></div>
</main>
<script nonce="${nonce}">
(()=>{
const $=id=>document.getElementById(id)
const key='fk-admin-link',path=location.origin+'/api/me/link'
const prior=()=>{try{return JSON.parse(sessionStorage.getItem(key))}catch{return null}}
const fragment=location.hash.slice(1)
let job=/^[0-9a-f]{64}$/.test(fragment)?{challenge:fragment,expires:Date.now()+300000}:prior()
let done=false,waiting=false
function finish(title,detail){
 done=true
 try{sessionStorage.removeItem(key)}catch{}
 job=null
 $('heading').textContent=title
 $('status').textContent=detail
 $('confirm').hidden=$('cancel').hidden=$('signin').hidden=true
}
function expired(){finish('Link expired','Return to Fold & Keep on your Pixel and start again.')}
if(!job||!Number.isFinite(job.expires)||job.expires<=Date.now()||!/^[0-9a-f]{64}$/.test(job.challenge))return expired()
if(fragment===job.challenge){
 history.replaceState(null,'','/api/me/link')
 try{sessionStorage.setItem(key,JSON.stringify(job))}catch{}
}
$('code').textContent=job.challenge.slice(-6).toUpperCase()
$('cancel').onclick=()=>finish('Cancelled','Return to the app. No approval was sent.')
setTimeout(()=>{if(!done&&!waiting)expired()},Math.max(1,job.expires-Date.now()))
const fail=()=>finish('Unable to verify','Return to the app and start again when connected.')
async function ready(){
 try{
  const clerk=window.Clerk
  await clerk.load()
  if(done)return
  if(!clerk.session){
   $('status').textContent='Sign in to your existing Fold & Keep account to review this request.'
   clerk.mountSignIn($('signin'),{routing:'hash',forceRedirectUrl:path,withSignUp:false})
   return
  }
  $('status').textContent='Compare this code with the one in the app.'
  $('confirm').hidden=false
  $('switch').onclick=async()=>{
   if(done||waiting)return
   try{await clerk.signOut({redirectUrl:path})}catch{fail()}
  }
  $('approve').onclick=async()=>{
   if(done||waiting)return
   if(Date.now()>=job.expires)return expired()
   waiting=true
   for(const id of ['approve','switch','cancel'])$(id).disabled=true
   $('status').textContent='Verifying administrator access…'
   try{
    const token=await clerk.session.getToken({skipCache:true})
    if(!token)return fail()
    const response=await fetch('https://foldkeep-pixel-preview.william-galebach.workers.dev/api/account/approve',{
     method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
     credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',
     body:JSON.stringify({challenge:job.challenge}),signal:AbortSignal.timeout(20000)
    })
    if(response.ok&&(await response.json()).ok===true)return finish('Pixel approved','Return to Fold & Keep on your Pixel to continue.')
    if(response.status===400)return expired()
    if(response.status===403)return finish('Access unavailable','Administrator access requires an approved account with a verified primary email address.')
    fail()
   }catch{fail()}
  }
 }catch{fail()}
}
const script=document.createElement('script')
script.dataset.clerkPublishableKey='pk_live_Y2xlcmsuY2FyZC1rZWVwZXIuanVzdGluZXRpZW4uY29tJA'
script.crossOrigin='anonymous'
script.src='https://clerk.card-keeper.justinetien.com/npm/@clerk/clerk-js@5/dist/clerk.browser.js'
script.onload=ready
script.onerror=fail
document.head.appendChild(script)
})()
</script></html>`
}
