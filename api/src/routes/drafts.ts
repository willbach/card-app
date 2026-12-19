import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { requireAuth,getUserId } from '../middleware/auth';
import { Env,Variables } from '../types/env';

const ownerOf=(c:Context<{Bindings:Env;Variables:Variables}>)=>c.env.ENVIRONMENT+':'+getUserId(c);
const app=new Hono<{Bindings:Env;Variables:Variables}>();
const id=z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const manifest=z.object({
  version:z.number().int().nonnegative().safe().max(Number.MAX_SAFE_INTEGER-1),
  summary:z.record(z.unknown()).refine(s=>JSON.stringify(s).length<=4096),
  payload:z.record(z.unknown()),
  imageIds:z.array(id).max(4000).refine(a=>a.length===new Set(a).size),
}).strict();
const day=86400000;
const limit=(maxSize:number)=>bodyLimit({maxSize,onError:c=>c.json({error:'Upload too large'},413)});
// A JSON snapshot refers to immutable blobs by ID. Embedded image data or
// transient device URIs would bypass the image lifecycle and break resume.
function safeRefs(payload:object,ids:Set<string>):boolean {
  const values:unknown[]=[payload];
  while(values.length){
    const value=values.pop();
    if(typeof value==='string' && /^data:image\//i.test(value))return false;
    if(!value||typeof value!=='object')continue;
    if('uri' in value && value.uri!==null)return false;
    if('$image' in value && (typeof value.$image!=='string'||!ids.has(value.$image)))return false;
    for(const item of Object.values(value))values.push(item);
  }
  return true;
}
const cacheControl='private, no-store';
type Index={draft:string;updated:number;version:number;summary:string;manifest:string;images:string};
const overview=(r:Index)=>({id:r.draft,version:r.version,updatedAt:r.updated,summary:JSON.parse(r.summary)});
const missing={error:'Draft or image not found'};
const conflict={error:'Draft changed. Reload before saving.'};

app.use('*',requireAuth,async(c,next)=>{
  c.header('Cache-Control',cacheControl);
  if(!c.env.DRAFTS)return c.json({error:'Private draft storage is unavailable'},503);
  const [,draft,image]=c.req.path.match(/\/drafts\/([^/]+)(?:\/images\/([^/]+))?/)||[];
  if((draft!==undefined&&!id.safeParse(draft).success)||(image!==undefined&&!id.safeParse(image).success))
    return c.json({error:'Invalid identifier'},400);
  await next();
});

app.get('/',async c=>{
  const {results}=await c.env.DB.prepare(`SELECT draft,updated,version,summary FROM scan_drafts
    WHERE owner=? AND version>0 ORDER BY updated DESC`).bind(ownerOf(c)).all<Index>();
  return c.json({drafts:results.map(overview)});
});

app.get('/:draft',async c=>{
  const row=await c.env.DB.prepare('SELECT * FROM scan_drafts WHERE owner=? AND draft=? AND version>0')
    .bind(ownerOf(c),c.req.param('draft')).first<Index>();
  if(!row)return c.json(missing,404);
  const object=await c.env.DRAFTS.get(row.manifest);
  if(!object)return c.json(conflict,409);
  return c.json({...overview(row),imageIds:JSON.parse(row.images),payload:await object.json()});
});

app.get('/:draft/images/:image',async c=>{
  const key=await c.env.DB.prepare('SELECT object_key FROM scan_images WHERE owner=? AND draft=? AND image=?')
    .bind(ownerOf(c),c.req.param('draft'),c.req.param('image')).first<string>('object_key');
  if(!key)return c.json(missing,404);
  const object=await c.env.DRAFTS.get(key);
  if(!object)return c.json(missing,404);
  return new Response(object.body,{headers:{'Content-Type':'image/jpeg','Cache-Control':cacheControl,
    'X-Content-Type-Options':'nosniff','Content-Length':String(object.size)}});
});

// No client-controlled names or public IMAGES routes can address this bucket.
async function stage(env:Env,body:string|ArrayBuffer,type:string){
  const key=env.ENVIRONMENT+'/private/'+crypto.randomUUID();
  await env.DB.prepare('INSERT INTO scan_cleanup VALUES(?,?)').bind(key,Date.now()+day).run();
  await env.DRAFTS.put(key,body,{httpMetadata:{contentType:type,cacheControl}});
  return key;
}
function ensureDraft(db:D1Database,owner:string,draft:string,now:number) {
  return db.prepare('INSERT OR IGNORE INTO scan_drafts(owner,draft,updated) VALUES(?,?,?)').bind(owner,draft,now);
}

app.put('/:draft/images/:image',limit(32*1024*1024),async c=>{
  if(c.req.header('content-type')?.split(';')[0].trim().toLowerCase()!=='image/jpeg')
    return c.json({error:'JPEG required'},415);
  const data=await c.req.arrayBuffer(),bytes=new Uint8Array(data);
  if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)
    return c.json({error:'Invalid JPEG'},400);
  const owner=ownerOf(c),{draft,image}=c.req.param(),db=c.env.DB;
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');
  const args=[owner,draft,image];
  const check=()=>db.prepare('SELECT digest FROM scan_images WHERE owner=? AND draft=? AND image=?')
    .bind(...args).first<string>('digest');
  const existing=await check();
  if(existing&&existing!==digest)return c.json({error:'Image ID already used'},409);
  const now=Date.now();
  if(existing){
    const renewal=await db.prepare(`UPDATE scan_images SET expires=CASE WHEN expires IS NULL THEN NULL ELSE ? END
      WHERE owner=? AND draft=? AND image=? AND digest=?`).bind(now+day,...args,digest).run();
    if(renewal.meta.changes)return c.json({ok:true});
  }
  const key=await stage(c.env,data,'image/jpeg');
  const [,insert]=await db.batch([
    ensureDraft(db,owner,draft,now),
    db.prepare(`INSERT OR IGNORE INTO scan_images(owner,draft,image,object_key,digest,expires)
      SELECT owner,draft,?,?,?,? FROM scan_drafts WHERE owner=? AND draft=? AND version>=0`)
      .bind(image,key,digest,now+day,owner,draft),
  ]);
  if(!insert.meta.changes){
    await removeObjects(c.env,[key]);
    if(await check()!==digest)return c.json(conflict,409);
  }
  return c.json({ok:true});
});

app.put('/:draft',limit(2*1024*1024),async c=>{
  const raw=await c.req.json().catch(error=>{if(error?.name==='BodyLimitError')throw error;return null;});
  if(Array.isArray(raw?.imageIds)&&raw.imageIds.length>4000)return c.json({error:'Too many images'},413);
  const parsed=manifest.safeParse(raw);
  if(!parsed.success)return c.json({error:'Invalid draft manifest'},400);
  const {version,summary,payload,imageIds}=parsed.data;
  if(!safeRefs({summary,payload},new Set(imageIds)))return c.json({error:'Invalid photo reference'},400);
  const owner=ownerOf(c),draft=c.req.param('draft'),now=Date.now(),db=c.env.DB;
  const key=await stage(c.env,JSON.stringify(payload),'application/json');
  const images=JSON.stringify(imageIds);
  // One compare-and-swap publishes the complete manifest only when every
  // image is present under this owner and draft. A failed PUT leaves the
  // previous revision intact, including all its images.
  const [,published]=await db.batch([
    ensureDraft(db,owner,draft,now),
    db.prepare(`UPDATE scan_drafts SET version=version+1,updated=?,summary=?,manifest=?,images=?
      WHERE owner=? AND draft=? AND version=? AND
      (SELECT count(*) FROM scan_images WHERE owner=? AND draft=? AND image IN (SELECT value FROM json_each(?)))=?`)
      .bind(now,JSON.stringify(summary),key,images,owner,draft,version,owner,draft,images,imageIds.length),
  ]);
  if(!published.meta.changes){
    await removeObjects(c.env,[key]);
    return c.json({error:'Stale revision or missing photos. Reload and retry.'},409);
  }
  return c.json({id:draft,updatedAt:now,...parsed.data,version:version+1});
});

app.delete('/:draft',async c=>{
  const version=c.req.query('version');
  if(!version||!/^\d{1,15}$/.test(version))return c.json({error:'Version required'},400);
  const owner=ownerOf(c),draft=c.req.param('draft'),now=Date.now(),db=c.env.DB;
  const [,removed]=await db.batch([
    ensureDraft(db,owner,draft,now),
    db.prepare(`UPDATE scan_drafts SET version=-1,updated=?,summary=NULL,manifest=NULL,images=NULL
      WHERE owner=? AND draft=? AND version=?`).bind(now,owner,draft,+version),
    db.prepare(`DELETE FROM scan_images WHERE owner=? AND draft=? AND EXISTS(
      SELECT 1 FROM scan_drafts WHERE owner=? AND draft=? AND version=-1)`).bind(owner,draft,owner,draft),
  ]);
  if(!removed.meta.changes){
    const current=await db.prepare('SELECT version FROM scan_drafts WHERE owner=? AND draft=?')
      .bind(owner,draft).first<number>('version');
    if(current===null||current<0)return c.json(missing,404);
    return c.json(conflict,409);
  }
  await cleanDrafts(c.env).catch(()=>console.warn('Draft cleanup deferred'));
  return c.json({ok:true});
});

async function removeObjects(env:Env,keys:string[]) {
  if(!keys.length)return;
  await env.DRAFTS.delete(keys);
  await env.DB.prepare('DELETE FROM scan_cleanup WHERE object_key IN (SELECT value FROM json_each(?))')
    .bind(JSON.stringify(keys)).run();
}

export async function cleanDrafts(env:Env,now=Date.now()){
  await env.DB.prepare(`DELETE FROM scan_images WHERE rowid IN (
    SELECT rowid FROM scan_images WHERE expires<=? AND object_key GLOB ? ORDER BY expires LIMIT 500)`).bind(now,env.ENVIRONMENT+'/*').run();
  const {results}=await env.DB.prepare('SELECT object_key FROM scan_cleanup WHERE after_ms<=? AND object_key GLOB ? ORDER BY after_ms LIMIT 500')
    .bind(now,env.ENVIRONMENT+'/*').all<{object_key:string}>();
  await removeObjects(env,results.map(r=>r.object_key));
}

export default app;
