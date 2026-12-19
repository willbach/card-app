import {fileURLToPath} from 'node:url';
import {readFile} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

export async function draftWorker(){
  // Exercise D1, separate R2 bindings, and the real Hono router.
  // Only Clerk identity is simulated. This Worker is created in memory.
  const code=(await build({stdin:{contents:`
    import {Hono} from 'hono';
    import drafts,{cleanDrafts} from './src/routes/drafts';
    import uploads from './src/routes/uploads';
    const app=new Hono();
    app.use('*',async (c,next)=>{c.set('userId',c.req.header('test-user'));await next()});
    app.route('/api/drafts',drafts);
    app.route('/api/uploads',uploads);
    app.post('/expire',async c=>{await cleanDrafts(c.env,Date.now()+90000000);return c.json({})});
    export default app;`,resolveDir:fileURLToPath(new URL('../',import.meta.url))},bundle:true,format:'esm',platform:'browser',write:false})).outputFiles[0].text;
  const mf=new Miniflare({modules:true,script:code,compatibilityDate:'2024-05-29',
    d1Databases:['DB'],r2Buckets:['DRAFTS','IMAGES'],bindings:{ENVIRONMENT:'test'}});
  try {
    const db=await mf.getD1Database('DB'),bucket=await mf.getR2Bucket('DRAFTS');
    const sql=await readFile(new URL('../migrations/0003_drafts.sql',import.meta.url),'utf8');
    for(const statement of sql.replace(/--[^\n]*/g,'').trim().split(/;\s*(?=CREATE|$)/i).filter(Boolean))
      await db.prepare(statement).run();
    return {mf,db,bucket};
  }catch(error){await mf.dispose();throw error;}
}
