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
      "export const Platform={OS:'web'}":`export const verifyToken=async token=>({sub:token});
      export function createClerkClient(){ throw Error('Unexpected Clerk admin call in library tests'); }`}));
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
  const {cardsApi:cards,albumsApi:albums,eventsApi:events,tagsApi:tags,cardImagesApi:images}=api;
  await assert.rejects(cards.list(),/Unauthorized/);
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
  await assert.rejects(cards.get(card.id),/not found/i);
  api.setAuthToken('owner');
  await api.deleteAccount();
  await assert.rejects(cards.list(),/deletion/);
  await api.eraseAccounts(env,Date.now()+360000);
  assert.equal(deleted,true);
  assert.equal((await env.IMAGES.list()).objects.length,0);
  assert.equal((await cards.list()).length,0);
  api.setAuthToken('other');
  assert.equal((await cards.get(other.id)).title,'Other');
  await cards.delete(other.id);
  console.log('Library API, image isolation and account removal passed.');
}finally{globalThis.fetch=original;await mf.dispose();}
