import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import test from 'node:test';

// Use the actual API client and the two mobile data transports. Stub only
// platform modules, Clerk's getter, and HTTP. No device or Clerk account.
const {build}=createRequire(new URL('../api/package.json',import.meta.url))('esbuild');
const base='https://app.example.test';
const result=await build({
  stdin:{contents:`
    export * from './src/lib/api';
    export {draftTransport} from './src/fold/draftApi';
    export {readPlan} from './src/fold/reminderApi';
  `,resolveDir:fileURLToPath(new URL('../',import.meta.url))},
  bundle:true,platform:'node',format:'esm',write:false,
  define:{'process.env.EXPO_PUBLIC_API_URL':JSON.stringify(base),'process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY':'"test"'},
  plugins:[{name:'platform',setup(b){
    b.onResolve({filter:/^(react-native|expo-secure-store)$/},args=>({path:args.path,namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},args=>({contents:args.path==='react-native'?
      "export const Platform={OS:'ios'}":"export const getItemAsync=async()=>null,deleteItemAsync=async()=>{},setItemAsync=async()=>{},WHEN_UNLOCKED_THIS_DEVICE_ONLY=1"}));
  }}],
});
const api=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'));
const exp=Math.floor(Date.now()/1000)+60;
const token=(sub='owner',sid='one',serial=0)=>'test.'+Buffer.from(JSON.stringify({sub,sid,serial,exp})).toString('base64url')+'.test';
const bind=(getToken=async()=>token(),onBlocked=()=>assert.fail('unexpected block'),sessionId='one',userId='owner')=>
  api.bindSession({userId,sessionId,getToken,onBlocked});
const read=()=>api.draftTransport('owner')('');
const plan=()=>api.readPlan('owner');
const denied=()=>Response.json({error:'Unauthorized'},{status:401});
const pending=()=>({status:401,json:async()=>({error:'Account deletion in progress'})});
const realFetch=globalThis.fetch;
test.afterEach(()=>{api.setAuthToken(null);globalThis.fetch=realFetch;});

test('missing initial token and provider failure can recover without remounting',async()=>{
  const flags=[];
  bind(async fresh=>{flags.push(fresh);return fresh?token():null;});
  globalThis.fetch=async()=>Response.json({});
  await Promise.all([plan(),read()]);
  assert.deepEqual(flags,[false,true]);
  let offline=true;
  bind(async()=>{if(offline)throw Error('offline');return token();});
  await assert.rejects(read(),{status:0});
  offline=false;
  await read();
  bind(async()=>null);
  await assert.rejects(plan(),{status:401});
});

test('a late refresh and cleanup cannot replace a subsequent user or session',async()=>{
  const old=Promise.withResolvers();
  const dispose=bind(()=>old.promise);
  const pendingToken=api.getValidToken();
  const next=token('second','two');
  bind(async()=>next,undefined,'two','second');
  dispose();
  old.resolve(token());
  assert.equal(await pendingToken,null);
  assert.equal(await api.getValidToken(),next);
  await assert.rejects(read(),{status:401});
  await assert.rejects(api.deleteAccount('owner'),{status:401});
});

test('subject and session mismatches never send a request',async()=>{
  globalThis.fetch=async()=>assert.fail('wrong token sent');
  for(const stale of [token('other'),token('owner','previous'),'invalid']){
    bind(async()=>stale);
    await assert.rejects(plan(),{status:401});
    await assert.rejects(read(),{status:401});
  }
});

test('401 retries once with a fresh token, preserves binary payload and limits retries',async()=>{
  const flags=[],seen=[],body=new Uint8Array([0,5,243]);
  bind(async fresh=>{flags.push(fresh);return token('owner','one',Number(fresh));});
  globalThis.fetch=async(url,init)=>{
    assert.equal(url,base+'/api/drafts/a/images/b');
    assert.equal(init.method,'PUT');
    assert.deepEqual(new Uint8Array(init.body),body);
    seen.push(new Headers(init.headers).get('Authorization'));
    return seen.length===1?denied():Response.json({saved:true});
  };
  assert.deepEqual(await api.draftTransport('owner')('/a/images/b','PUT',body),{saved:true});
  assert.deepEqual(flags,[false,true]);
  assert.deepEqual(seen,['Bearer '+token(),'Bearer '+token('owner','one',1)]);
  let calls=0;
  globalThis.fetch=async()=>{calls++;return denied();};
  await assert.rejects(plan(),{status:401});
  assert.equal(calls,2);
});

test('concurrent deletion responses block exactly once without clone or retry',async()=>{
  let alerts=0;
  bind(undefined,()=>alerts++);
  globalThis.fetch=async()=>pending();
  await Promise.all([assert.rejects(plan(),{status:401}),assert.rejects(read(),{status:401})]);
  assert.equal(alerts,1);
  assert.equal(await api.getValidToken(),null);
});

test('a stale response cannot sign out a new session even when the owner is the same',async()=>{
  const started=Promise.withResolvers(),reply=Promise.withResolvers();
  bind();
  globalThis.fetch=async()=>{started.resolve();return reply.promise;};
  const first=read();
  await started.promise;
  const next=token('owner','two');
  bind(async()=>next,undefined,'two');
  reply.resolve(pending());
  await assert.rejects(first,{status:401});
  assert.equal(await api.getValidToken(),next);
});

test('pending deletion before DELETE acknowledgement still confirms explicit sign-out',async()=>{
  const started=Promise.withResolvers(),reply=Promise.withResolvers();
  bind();
  globalThis.fetch=async(url,init)=>{
    if(init.method==='DELETE'){started.resolve();return reply.promise;}
    return pending();
  };
  const confirmation=api.deleteAccount('owner');
  await started.promise;
  await assert.rejects(plan(),{status:401});
  reply.resolve(Response.json({accepted:true},{status:202}));
  assert.deepEqual(await confirmation,{accepted:true});
  bind();
  globalThis.fetch=async()=>pending();
  assert.deepEqual(await api.deleteAccount('owner'),{accepted:true});
  bind();
  globalThis.fetch=async()=>denied();
  await assert.rejects(api.deleteAccount('owner'),{status:401});
});
