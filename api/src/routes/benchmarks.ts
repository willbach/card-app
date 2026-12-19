// Device-only, short-lived test material. No draft keys or generic download route.
import {Hono} from 'hono';
import {z} from 'zod';
import {adminSession} from './pixelAccount';
import type {Env,Variables} from '../types/env';

const app = new Hono<{Bindings:Env;Variables:Variables}>();
const day = 86400000;
const id = z.string().regex(/^[a-f0-9]{32}$/);
const epoch = z.number().int().positive().safe();
const action = z.object({epoch,change:id,action:z.enum(['enable','disable','purge'])}).strict();
const coordinate = z.number().min(0).max(1);
const point = z.object({x:coordinate,y:coordinate}).strict();
const pages = z.array(z.array(point).length(4)).length(2);
const geometry = z.object({
 schema:z.literal(1), format:z.enum(['top','folded']), turn:z.number().int().min(0).max(3),
 width:z.number().int().positive(),height:z.number().int().positive(),
 auto:z.object({method:z.enum(['legacy','opencv']),pages}).strict().nullable(),pages
}).strict();
const packet=z.object({epoch,geometry}).strict();
type Access={enabled:number;epoch:number;last_change:string|null};

// The encoder always produces a fresh baseline JPEG. Reject ancillary metadata,
// truncated frames, unexpected dimensions and trailing files.
function cleanJpeg(data:Uint8Array,w:number,h:number) {
 if(data[0]!==255||data[1]!==216||data[data.length-2]!==255||data[data.length-1]!==217)return false;
 let frame=false;
 for(let pos=2;pos+4<data.length;){
  if(data[pos++]!==255)return false;
  const tag=data[pos++],size=data[pos]*256+data[pos+1];
  if(size<2||pos+size>data.length)return false;
  if(tag===0xe0){
   if(size!==16||String.fromCharCode(...data.slice(pos+2,pos+7))!=='JFIF\0')return false;
  }else if(tag===0xc0){
   if(size<8||data[pos+3]*256+data[pos+4]!==h||data[pos+5]*256+data[pos+6]!==w)return false;
   frame=true;
  }else if(tag===0xda){
   if(!frame)return false;
   for(let i=pos+size;i<data.length-2;i++){
    if(data[i]===255&&data[i+1]!==0&&(data[i+1]<208||data[i+1]>215))return false;
   }
   return true;
  }else if(![0xc4,0xdb,0xdd].includes(tag))return false;
  pos+=size;
 }
 return false;
}

export async function cleanBenchmarks(env:Env,now=Date.now()){
 await env.DB.prepare('DELETE FROM spread_examples WHERE expires<=?').bind(now).run();
 const {results}=await env.DB.prepare('SELECT object_key FROM spread_cleanup WHERE due<=? LIMIT 200')
  .bind(now).all<{object_key:string}>();
 const keys=results.map(r=>r.object_key).filter(key=>/^benchmark\/[a-f0-9-]{36}\.jpg$/.test(key));
 if(!keys.length)return;
 await env.DRAFTS.delete(keys);
 await env.DB.prepare('DELETE FROM spread_cleanup WHERE object_key IN (SELECT value FROM json_each(?))')
  .bind(JSON.stringify(keys)).run();
}

const access=(env:Env,owner:string)=>env.DB.prepare('SELECT * FROM spread_access WHERE owner=?')
 .bind(owner).first<Access>();
async function status(env:Env,owner:string){
 const row=await access(env,owner);
 const count=await env.DB.prepare('SELECT count(*) FROM spread_examples WHERE owner=? AND expires>?')
  .bind(owner,Date.now()).first<number>('count(*)');
 return {enabled:!!row?.enabled,epoch:row?.epoch,lastChange:row?.last_change,count};
}
app.use('*',async (c,next)=>{
 if(c.env.ENVIRONMENT!=='pixel'||!await access(c.env,c.get('userId')!))return c.json({error:'Not enrolled'},403);
 try{
  // Legacy Android clears ordinary draft authorization on a global 403.
  if(!await adminSession(c.env,c.get('userId')!))return c.json({error:'Not found'},404);
 }catch{return c.json({error:'Verification unavailable'},503)}
 await next();
});
app.get('/',async c=>c.json(await status(c.env,c.get('userId')!)));
app.put('/',async c=>{
 const parsed=action.safeParse(await c.req.json().catch(()=>null));
 if(!parsed.success)return c.json({error:'Invalid change'},400);
 const {change,action:op,epoch}=parsed.data,owner=c.get('userId')!,db=c.env.DB;
 const steps=[db.prepare(`UPDATE spread_access SET epoch=epoch+1,last_change=?,
   enabled=CASE WHEN ?='purge' THEN enabled ELSE ? END WHERE owner=? AND epoch=?`)
   .bind(change,op,Number(op==='enable'),owner,epoch)];
 if(op==='purge')steps.push(db.prepare(`DELETE FROM spread_examples WHERE owner=? AND EXISTS(
   SELECT 1 FROM spread_access WHERE owner=? AND epoch=? AND last_change=?)`).bind(owner,owner,epoch+1,change));
 await db.batch(steps);
 if((await access(c.env,owner))?.last_change!==change)return c.json({error:'Refresh settings'},409);
 if(op==='purge')await cleanBenchmarks(c.env);
 return c.json(await status(c.env,owner));
});
app.put('/images/:id',async c=>{
 const owner=c.get('userId')!,example=c.req.param('id'),db=c.env.DB;
 const body=new Uint8Array(await c.req.arrayBuffer());
 if(!id.safeParse(example).success||body.length<8)return c.json({error:'Invalid example'},400);
 const size=new DataView(body.buffer).getUint32(0);
 if(size>4096||size+4>=body.length)return c.json({error:'Invalid header'},400);
 let meta;
 try{meta=packet.parse(JSON.parse(new TextDecoder().decode(body.subarray(4,size+4))))}
 catch{return c.json({error:'Invalid geometry'},400)}
 const row=await access(c.env,owner);
 if(!row?.enabled||row.epoch!==meta.epoch)return c.json({error:'Settings changed'},409);
 const {width,height}=meta.geometry;
 const jpeg=body.subarray(size+4);
 if(!cleanJpeg(jpeg,width,height))return c.json({error:'Clean JPEG required'},400);
 const key='benchmark/'+crypto.randomUUID()+'.jpg',now=Date.now();
 // Register cleanup before uploading. The publication transaction claims
 // this key only if no intervening stop or purge invalidated the upload.
 await db.prepare('INSERT INTO spread_cleanup VALUES(?,?)').bind(key,now+3600000).run();
 await c.env.DRAFTS.put(key,jpeg,{httpMetadata:{contentType:'image/jpeg',cacheControl:'private, no-store'}});
 const [saved]=await db.batch([
  db.prepare(`INSERT OR IGNORE INTO spread_examples(owner,example,object_key,geometry,created,expires)
   SELECT owner,?,?,?,?,? FROM spread_access WHERE owner=? AND enabled=1 AND epoch=?`)
   .bind(example,key,JSON.stringify(meta.geometry),now,now+30*day,owner,meta.epoch),
  db.prepare('UPDATE spread_cleanup SET due=0 WHERE object_key=?').bind(key),
 ]);
 await cleanBenchmarks(c.env);
 if(!saved.meta.changes&&!await db.prepare('SELECT 1 FROM spread_examples WHERE owner=? AND example=?')
    .bind(owner,example).first())return c.json({error:'Settings changed'},409);
 return c.json({ok:true});
});
export default app;
