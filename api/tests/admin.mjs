import {strict as assert} from 'node:assert';
import {build} from 'esbuild';
import {Miniflare} from 'miniflare';
import {randomBytes} from 'node:crypto';

// Authentication fixtures live only inside this isolated test Worker.
// A token always claims an approved address. Only Clerk's primary record counts.
const clerk=`
let scenario;
export async function verifyToken(token){
 if(token==='invalid')throw Error('Bad token');
 scenario=token;
 return {sub:'user_test',sid:token==='missing'?undefined:'sess_test',email:'approved@example.test',
   act:token==='actor'?{}:null}
}
export function createClerkClient(){
 return {
  users:{getUser:async id=>{
   if(scenario==='offline')throw Error('unavailable')
   return {id,banned:scenario==='banned',locked:scenario==='locked',
    primaryEmailAddressId:scenario==='noPrimary'?null:scenario==='secondary'?'second':'first',
    emailAddresses:[{id:'first',emailAddress:'Approved@example.test',verification:{status:scenario==='unverified'?'unverified':'verified'}},
      {id:'second',emailAddress:'other@example.test',verification:{status:'verified'}}]
   }
  }},
  sessions:{getSession:async id=>({id,userId:scenario==='mismatch'?'user_other':'user_test',
   status:scenario==='revoked'?'revoked':'active',actor:null,
   expireAt:Date.now()+(scenario==='expired'?-60000:60000),abandonAt:Date.now()+60000})}
 }
}`;
const code=(await build({stdin:{contents:`
import {Hono} from 'hono';
import routes from './src/routes/admin';
const app=new Hono().route('/api/me',routes);
export default app;`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'browser',external:['node:*'],write:false,
plugins:[{name:'mock-clerk',setup(b){
 b.onResolve({filter:new RegExp("^@clerk/backend$")},()=>({path:"clerk",namespace:"mock"})); b.onLoad({filter:/.*/,namespace:'mock'},()=>({contents:clerk}));
}}]})).outputFiles[0].text;
const secret=randomBytes(32).toString('hex');
const bindings={CLERK_SECRET_KEY:'test',ADMIN_RECHECK_SECRET:secret,ADMIN_EMAILS:'another@example.test, APPROVED@example.test '};
const opts={script:code,modules:true,compatibilityDate:'2024-05-29',compatibilityFlags:['nodejs_compat'],bindings};
const mf=new Miniflare(opts);
try{
 const identity={userId:'user_test',sessionId:'sess_test'};
 const req=async(token,body)=>{
  const response=await mf.dispatchFetch('https://example.test/api/me/'+(body?'recheck':'admin'),
   {headers:token?{Authorization:'Bearer '+token}:{},...body&&{method:'POST',body:JSON.stringify(body)}});
  assert.match(response.headers.get('Cache-Control'),/no-store/);
  return [response.status,await response.json()];
 };
 for(const token of ['', 'invalid'])assert.equal((await req(token))[0],401);
 for(const token of ['missing','secondary','noPrimary','unverified','banned','locked','revoked','expired','actor','mismatch']){
  assert.deepEqual(await req(token),[200,{admin:false}]);
 }
 assert.deepEqual(await req('offline'),[503,{admin:false}]);
 assert.deepEqual(await req('valid'),[200,{admin:true,...identity}]);
 assert.deepEqual(await req('invalid',identity),[401,{admin:false}]);
 assert.deepEqual(await req(secret,{...identity,email:'approved@example.test'}),[400,{admin:false}]);
 assert.deepEqual(await req(secret,identity),[200,{admin:true}]);
 assert.deepEqual(await req('revoked'),[200,{admin:false}]);
 assert.deepEqual(await req(secret,identity),[200,{admin:false}]);
 await mf.setOptions({...opts,bindings:{...bindings,ADMIN_EMAILS:''}});
 assert.deepEqual(await req('valid'),[200,{admin:false}]);
 const link=await mf.dispatchFetch('https://example.test/api/me/link');
 assert.equal(link.status,200);
 assert.match(link.headers.get('content-security-policy'),/frame-ancestors 'none'/);
 assert.match(await link.text(),/Approve this Pixel/);
 console.log('Admin tests passed: verified primary only, live sessions, isolated recheck, no-store and link.');
}finally{await mf.dispose();}
