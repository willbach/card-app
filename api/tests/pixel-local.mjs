import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {pathToFileURL} from 'node:url';

export async function localPixel(fingerprint,port=0,admin=null) {
  if(!/^[a-f0-9]{64}$/.test(fingerprint)) throw Error('Provide SHA-256 fingerprint in lowercase hex');
  const code=(await build({entryPoints:['src/pixel.ts'],bundle:true,format:'esm',platform:'browser',external:['node:*'],write:false})).outputFiles[0].text;
  const mf=new Miniflare({modules:true,script:code,host:'127.0.0.1',port,
    compatibilityDate:'2025-12-01',compatibilityFlags:['nodejs_compat'],
    ratelimits:{LINK_LIMIT:{simple:{limit:100,period:60}}},
    serviceBindings:admin?{ADMIN_API:admin.verify}:{},
    d1Databases:['DB'],r2Buckets:['DRAFTS'],bindings:{ENVIRONMENT:'pixel',DEVICE_FINGERPRINT:fingerprint,...(admin?{ADMIN_RECHECK_SECRET:admin.secret}:{})}});
  const db=await mf.getD1Database('DB');
  for(const file of ['migrations/0003_drafts.sql','preview/nonces.sql','preview/benchmarks.sql','preview/accounts.sql']){
    const sql=await readFile(file,'utf8');
    for(const statement of sql.replace(/--[^\n]*/g,'').trim().split(/;\s*(?=CREATE|$)/i).filter(Boolean))
      await db.prepare(statement).run();
  }
  return mf;
}

if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const mf=await localPixel(process.argv[2]??'',8795);
  console.log((await mf.ready).origin);
}
