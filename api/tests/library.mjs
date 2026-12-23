import {createHmac} from 'node:crypto';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';

// Exercise the actual mobile client against the Worker with disposable storage.
// Replace Clerk, the React Native platform flag and outbound HTTP only.
const compiled=await build({stdin:{contents:`
  export {default as worker} from './src/index';
  export {eraseAccounts} from './src/routes/account';
  export * from '../src/lib/api';
`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false,
  define:{'process.env.EXPO_PUBLIC_API_URL':'"https://local.test"'},
  plugins:[{name:'test-platform',setup(b){
    b.onResolve({filter:/^(@clerk\/backend|react-native)$/},args=>({path:args.path,namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},args=>({contents:args.path==='react-native'?
      "export const Platform={OS:'web'}":`export const verifyToken=async token=>({sub:token,sid:'sess_test'});
      export function createClerkClient(){return {
        users:{getUser:async id=>({id,createdAt:id==='other'?1:Date.now(),primaryEmailAddressId:'a',
          emailAddresses:[{id:'a',emailAddress:'admin@example.test',verification:{status:'verified'}}]})},
        sessions:{getSession:async id=>({id,userId:'user_admin',status:'active',expireAt:Date.now()+10000,abandonAt:Date.now()+10000})}
      }}`}));
  }}]});
const api=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response(null)}}',
  d1Databases:['DB'],r2Buckets:['IMAGES','DRAFTS']});
const original=globalThis.fetch;
try{
  const DB=await mf.getD1Database('DB');
  const env={DB,IMAGES:await mf.getR2Bucket('IMAGES'),DRAFTS:await mf.getR2Bucket('DRAFTS'),ENVIRONMENT:'test'};
  for(const name of (await readdir('migrations')).filter(n=>n.endsWith('.sql')).sort()){
    const sql=await readFile('migrations/'+name,'utf8');
    for(const stmt of sql.replace(/--[^\n]*/g,'').trim().split(/;\s*(?=CREATE|$)/i).filter(Boolean))
      await DB.prepare(stmt).run();
  }
  let deleted=false;
  globalThis.fetch=async(url,options)=>{
    if(url.startsWith('data:'))return original(url);
    if(url==='https://api.clerk.com/v1/users/owner' && options.method==='DELETE'){
      deleted=true;return new Response('{}');
    }
    assert.equal(new URL(url).origin,'https://local.test');
    return api.worker.fetch(new Request(url,options),env);
  };
  env.PROMO_KEY='test';
  const promo=(action,code,token,preview=true)=>fetch('https://local.test/api/promotions'+action,{
    method:code?'POST':'GET',body:code?JSON.stringify({code,preview,userId:'other'}):undefined,
    headers:token?{Authorization:'Bearer '+token}:{}
  });
  const free=async token=>(await (await promo('',null,token)).json()).free;
  for(const [code,offer] of [['123456','free'],['012345','annual_promo']]){
    const hash=createHmac('sha256',env.PROMO_KEY).update(code).digest();
    await DB.prepare('INSERT INTO promotion_codes(digest,offer) VALUES (?,?)')
      .bind(Buffer.from(hash).toString('hex'),offer).run();
    assert.deepEqual(await (await promo('/check',' '+code.toLowerCase())).json(),{offer});
    assert.equal((await promo('/redeem',code)).status,401);
  }
  assert.equal((await promo('/check','555555')).status,404);
  assert.equal((await promo('/check','123456',null,false)).status,404);
  assert.equal((await promo('/redeem','123456','other',false)).status,404);
  env.ENVIRONMENT='production';
  env.PROMO_LIMIT={limit:async()=>({success:false})};
  assert.equal((await promo('/check','012345')).status,429);
  env.PROMO_LIMIT={limit:async()=>({success:true})};
  assert.equal((await promo('/redeem','123456','other')).status,403);
  env.CLERK_SECRET_KEY='test';env.ADMIN_EMAILS='admin@example.test';
  assert.equal((await promo('/redeem','123456','user_admin')).status,200);
  assert.equal(await free('user_admin'),true);
  assert.equal(await free('other'),false);
  env.ENVIRONMENT='test';
  assert.equal(await free('owner'),false);
  assert.equal((await promo('/redeem','012345','other')).status,200);
  assert.equal(await free('other'),false);
  for(let i=0;i<2;i++)assert.equal((await promo('/redeem','123456','owner')).status,200);
  assert.equal(await free('owner'),true);
  assert.equal(await free('other'),false);
  await DB.prepare('UPDATE promotion_codes SET enabled=0').run();
  assert.equal((await promo('/redeem','123456','other')).status,404);
  assert.equal(await free('owner'),true);
  const reviews=async()=>{
    const res=await fetch('https://local.test/api/onboarding/v1/reviews',{});
    assert.equal(res.status,200);
    assert.equal(res.headers.get('cache-control'),'no-store');
    return (await res.json()).reviews;
  };
  await DB.prepare("INSERT INTO onboarding_reviews(quote) VALUES ('draft')").run();
  assert.deepEqual(await reviews(),[]);
  const published=[];
  for(let n=1;n<=6;n++){
    const quote='Test '+n,author=n%2?'Byline':null;
    await DB.prepare('INSERT INTO onboarding_reviews(quote,author,approved_at) VALUES (?,?,?)')
      .bind(quote,author,n).run();
    published.unshift({quote,author});
    assert.deepEqual(await reviews(),n<3?[]:published.slice(0,5));
  }
  await DB.prepare('UPDATE onboarding_reviews SET approved_at=NULL WHERE approved_at>2').run();
  assert.deepEqual(await reviews(),[]);

  const track=(action,id,token)=>fetch('https://local.test/api/onboarding/v1/'+action,{
    method:'POST',body:JSON.stringify({id}),headers:token?{Authorization:'Bearer '+token}:{}
  }).then(r=>r.status);
  const report=token=>fetch('https://local.test/api/me/admin/onboarding',{headers:{Authorization:'Bearer '+token}});
  env.CLERK_SECRET_KEY='test';env.ADMIN_EMAILS='admin@example.test';
  const a='70000000-0000-4000-8000-000000000000',b='8'+a.slice(1),abandoned='1'+a.slice(1);
  assert.equal(await track('shown','bad'),400);
  for(const id of [a,b,a,abandoned])assert.equal(await track('shown',id),204);
  assert.equal(await track('complete',a),401);
  for(const [id,token] of [[a,'owner'],[a,'owner'],[abandoned,'owner'],[b,'other']])
    assert.equal(await track('complete',id,token),204);
  assert.equal((await report('user_other')).status,403);
  assert.deepEqual((await (await report('user_admin')).json()).results,[
    {variant:'A',starts:2,signups:1,returning_users:0,signup_percent:50},
    {variant:'B',starts:1,signups:0,returning_users:1,signup_percent:0}
  ]);
  const {cardsApi:cards,albumsApi:albums,eventsApi:events,tagsApi:tags,cardImagesApi:images}=api;
  await assert.rejects(cards.list(),{status:401,message:'Please sign in again to continue.'});
  // The client now rejects requests without a token before reaching HTTP.
  api.setAuthToken('owner');
  const workerFetch=globalThis.fetch;
  try{
    const internal='SQL failed at private.example with HTTP 503';
    const safe=status=>error=>{
      assert.equal(error.status,status);
      assert.doesNotMatch(error.message,/SQL|private|HTTP|[0-9]{3}|<html>/);
      return true;
    };
    globalThis.fetch=async()=>Response.json({error:internal,detail:internal},{status:503});
    await assert.rejects(cards.list(),safe(503));
    await assert.rejects(tags.create({name:'Test'}),safe(503));
    globalThis.fetch=async url=>url.startsWith('data:')?original(url):new Response(internal,{status:413});
    await assert.rejects(images.upload('test','data:image/jpeg;base64,QQ==','front'),safe(413));
    globalThis.fetch=async()=>new Response('<html>'+internal+'</html>');
    await assert.rejects(cards.get('test'),safe(502));
    globalThis.fetch=async()=>{throw new TypeError(internal)};
    await assert.rejects(cards.list(),safe(0));
  }finally{globalThis.fetch=workerFetch;}
  api.setAuthToken('owner');
  const card=await cards.create({title:'Birthday'});
  assert.equal((await cards.update(card.id,{title:'New'})).title,'New');
  assert.equal((await cards.toggleFavorite(card.id)).isFavorite,true);
  assert.equal((await cards.list({isFavorite:true})).length,1);
  await cards.toggleArchive(card.id);
  assert.equal((await cards.list()).length,0);
  await cards.toggleArchive(card.id);
  const tag=await tags.create({name:'Test'});
  await cards.addTag(card.id,tag.id);
  assert.equal((await cards.get(card.id)).tags[0].id,tag.id);
  await cards.removeTag(card.id,tag.id);
  await tags.delete(tag.id);
  for(const group of [albums,events]){
    const item=await group.create({name:'Test'});
    assert.equal((await group.list())[0].id,item.id);
    await group.update(item.id,{name:'Updated'});
    await group.addCard(item.id,card.id);
    assert.equal((await group.get(item.id)).cards[0].id,card.id);
    await group.removeCard(item.id,card.id);
    await group.delete(item.id);
  }
  const jpg='data:image/jpeg;base64,'+(await readFile('../assets/fold/sophie.jpg')).toString('base64');
  const image=await images.upload(card.id,jpg,'front');
  await images.reorder(card.id,[image.id]);
  const read=user=>fetch('https://local.test'+image.imageUrl,{headers:{Authorization:'Bearer '+user}});
  assert.equal((await read('owner')).status,200);
  assert.equal((await read('other')).status,404);
  api.setAuthToken('other');
  const other=await cards.create({title:'Other'});
  assert.equal((await cards.list()).length,1);
  await assert.rejects(cards.get(card.id),{status:404});
  api.setAuthToken('owner');
  await api.deleteAccount();
  // Simulate a still-valid token in another client to exercise the server block.
  api.setAuthToken('owner');
  await assert.rejects(cards.list(),{status:401});
  await api.eraseAccounts(env,Date.now()+360000);
  assert.equal(deleted,true);
  assert.equal(await free("owner"),false);
  assert.equal((await (await report('user_admin')).json()).results[0].signups,0);
  assert.equal((await env.IMAGES.list()).objects.length,0);
  // A fresh client after cleanup should find no data for the erased owner.
  api.setAuthToken('owner');
  assert.equal((await cards.list()).length,0);
  api.setAuthToken('other');
  assert.equal((await cards.get(other.id)).title,'Other');
  await cards.delete(other.id);
  console.log('Library API, image isolation and account removal passed.');
}finally{globalThis.fetch=original;await mf.dispose();}
