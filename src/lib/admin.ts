// The server is the sole authority. Token claims only narrow the lifetime
// of a positive response and prevent reusing it for another Clerk session.
export async function adminUntil(
  base:string|undefined, user:string, session:string,
  getToken:()=>Promise<string|null>, signal:AbortSignal,
):Promise<number>{
  try{
    if(!user||!session||base===undefined||signal.aborted)return 0;
    if(base!==''&&new URL(base).protocol!=='https:')return 0;
    const token=await getToken();
    if(!token||signal.aborted)return 0;
    const claims=JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/')));
    if(claims.sub!==user||claims.sid!==session||!Number.isSafeInteger(claims.exp))return 0;
    const expires=Math.min(claims.exp*1000,Date.now()+60_000);
    if(expires<=Date.now())return 0;
    const response=await fetch(base.replace(/\/+$/,'')+'/api/me/admin',{
      signal, credentials:'omit', cache:'no-store',redirect:'error',
      headers:{Authorization:'Bearer '+token,Accept:'application/json'},
    });
    if(!response.ok||response.redirected)return 0;
    const result=await response.json();
    return result?.admin===true&&result.userId===user&&result.sessionId===session&&!signal.aborted&&expires>Date.now()?expires:0;
  }catch{return 0;}
}
