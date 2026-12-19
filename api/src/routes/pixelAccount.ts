import {createHash,randomBytes} from 'node:crypto';
import {Hono,type Context} from 'hono';
import {z} from 'zod';
import type {Env,Variables} from '../types/env';

export type PixelEnv=Env & {
 DEVICE_FINGERPRINT?:string;
 ADMIN_API?:Fetcher;
 ADMIN_RECHECK_SECRET?:string;
 LINK_LIMIT?:RateLimit;
};
type Pixel={Bindings:PixelEnv;Variables:Variables};
const loginOrigin='https://card-keeper.justinetien.com';
const account='/api/account';
const approve=account+'/approve';
const digest=(token:string)=>createHash('sha256').update(token).digest('hex');
const challenge=z.object({challenge:z.string().regex(/^[a-f0-9]{64}$/)}).strict();
const principal=z.object({admin:z.literal(true),userId:z.string().min(1).max(128),sessionId:z.string().min(1).max(128)});
const lifetime=8*3600*1000;

async function allowed(c:Context<Pixel>){
 const key=(c.req.method==='GET'?'check:':'link:')+(c.req.header('CF-Connecting-IP')||'unknown');
 return c.env.LINK_LIMIT && (await c.env.LINK_LIMIT.limit({key})).success;
}
export async function cleanAccounts(db:D1Database){
 await db.batch([
  db.prepare('DELETE FROM pixel_links WHERE expires<=?').bind(Date.now()),
  db.prepare('DELETE FROM pixel_account_nonces WHERE expires<?').bind(Math.floor(Date.now()/1000))
 ]);
}
// Only signed account calls can enter here. Keep this separate from enrolled
// draft nonces so anonymous requests cannot exhaust the private replay guard.
export async function accountNonce(c:Context<Pixel>,nonce:string,expires:number){
 if(!await allowed(c))return false;
 // Only state-changing calls need to record a nonce. An account read is a
 // live role check and never returns a token or any identity information.
 if(c.req.method==='GET')return true;
 const db=c.env.DB;
 const result=await db.prepare(`INSERT OR IGNORE INTO pixel_account_nonces
  SELECT ?,? WHERE (SELECT COUNT(*) FROM pixel_account_nonces)<8192`).bind(nonce,expires).run();
 return !!result.meta.changes;
}
async function verifier(env:PixelEnv,path:string,authorization:string,body?:string){
 if(!env.ADMIN_API||!env.ADMIN_RECHECK_SECRET)throw Error('Verification unavailable');
 const response=await env.ADMIN_API.fetch(loginOrigin+path,{
  method:body?'POST':'GET',headers:{Authorization:authorization,...(body?{'Content-Type':'application/json'}:{})},
  redirect:'manual',body,signal:AbortSignal.timeout(8000)
 });
 if(response.status===401||response.status===403)return {admin:false};
 if(response.status!==200)throw Error('Verification unavailable');
 return await response.json<{admin?:boolean}>();
}
// This is the only browser-facing operation. No device ID or access token
// is accepted from a browser as a substitute for a verified Clerk session.
export const approval=new Hono<Pixel>();
approval.use(approve,async(c,next)=>{
 if(c.req.header('Origin')!==loginOrigin)return c.json({error:'Origin denied'},403);
 c.header('Access-Control-Allow-Origin',loginOrigin);
 c.header('Vary','Origin');
 c.header('Access-Control-Allow-Methods','POST, OPTIONS');
 c.header('Access-Control-Allow-Headers','Authorization, Content-Type');
 await next();
});
approval.options(approve,c=>c.body(null,204));
approval.post(approve,async c=>{
 const denied=()=>c.json({error:'Not authorized'},403);
 const invalid=()=>c.json({error:'Expired or invalid link'},400);
 if(!await allowed(c))return c.json({error:'Try later'},429);
 const auth=c.req.header('Authorization')||'';
 if(!/^Bearer [A-Za-z0-9._-]{16,8192}$/.test(auth))return denied();
 if(!/^application\/json(?:;|$)/i.test(c.req.header('Content-Type')||'')||
    !/^[1-9]\d{0,2}$/.test(c.req.header('Content-Length')||''))return invalid();
 const parsed=challenge.safeParse(await c.req.json().catch(()=>null));
 if(!parsed.success)return invalid();
 const hash=digest(parsed.data.challenge);
 if(!await c.env.DB.prepare('SELECT 1 FROM pixel_links WHERE challenge_hash=? AND expires>?').bind(hash,Date.now()).first())return invalid();
 try{
  const verified=principal.safeParse(await verifier(c.env,'/api/me/admin',auth));
  if(!verified.success)return denied();
  const result=await c.env.DB.prepare(`UPDATE pixel_links SET challenge_hash=NULL,account_id=?,session_id=?,expires=?
   WHERE challenge_hash=? AND expires>?`).bind(verified.data.userId,verified.data.sessionId,Date.now()+lifetime,hash,Date.now()).run();
  if(!result.meta.changes)return invalid();
  return c.json({ok:true});
 }catch{return c.json({error:'Verification unavailable'},503)}
});

type Link={expires:number;account_id:string;session_id:string};
export async function adminSession(env:PixelEnv,device:string){
 const db=env.DB;
 const row=await db.prepare('SELECT * FROM pixel_links WHERE device=? AND session_id IS NOT NULL AND expires>?').bind(device,Date.now()).first<Link>();
 if(!row)return 0;
 const result=await verifier(env,'/api/me/recheck','Bearer '+env.ADMIN_RECHECK_SECRET,
   JSON.stringify({userId:row.account_id,sessionId:row.session_id}));
 if(result?.admin!==true){
  await db.prepare('DELETE FROM pixel_links WHERE device=? AND session_id=?').bind(device,row.session_id).run();
  return 0;
 }
 // Reject any link replaced, expired or signed out during the provider check.
 return await db.prepare('SELECT expires FROM pixel_links WHERE device=? AND session_id=? AND account_id=? AND expires>?')
   .bind(device,row.session_id,row.account_id,Date.now()).first<number>('expires')||0;
}
export const accountRoutes=new Hono<Pixel>();
accountRoutes.put(account,async c=>{
 if(!c.env.ADMIN_RECHECK_SECRET||!c.env.ADMIN_API)return c.json({error:'Unavailable'},503);
 const data=await c.req.json().catch(()=>null);
 if(data?.action!=='start')return c.json({error:'Invalid request'},400);
 const device=c.get('userId')!,value=randomBytes(32).toString('hex'),expires=Date.now()+300000;
 const result=await c.env.DB.prepare(`INSERT INTO pixel_links(device,challenge_hash,expires)
   SELECT ?,?,? WHERE (SELECT count(*) FROM pixel_links)<256 OR EXISTS(SELECT 1 FROM pixel_links WHERE device=?)
   ON CONFLICT(device) DO UPDATE SET challenge_hash=excluded.challenge_hash,expires=excluded.expires,session_id=NULL,account_id=NULL`)
   .bind(device,digest(value),expires,device).run();
 if(!result.meta.changes)return c.json({error:'Try later'},429);
 return c.json({challenge:value,expires});
});
accountRoutes.delete(account,async c=>{
 await c.env.DB.prepare('DELETE FROM pixel_links WHERE device=?').bind(c.get('userId')).run();
 return c.body(null,204);
});
accountRoutes.get(account,async c=>{
 const device=c.get('userId')!;
 try{
  const expires=await adminSession(c.env,device);
  return c.json({admin:!!expires,expires,enrolled:device===c.env.DEVICE_FINGERPRINT});
 }catch{return c.json({error:'Verification unavailable'},503)}
});
