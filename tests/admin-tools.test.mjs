import test from 'node:test';
import assert from 'node:assert/strict';
import {adminUntil} from '../src/lib/admin.ts';
import {testRoute,AdminTools,canPreviewCollection} from '../src/fold/AdminTools.ts';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';

const endpoint='https://service.test';
const grant={admin:true,userId:'account',sessionId:'active'};
const token=(fields={})=>'mock.'+Buffer.from(JSON.stringify({
 sub:'account',sid:'active',exp:Math.floor(Date.now()/1000)+180,...fields
})).toString('base64url')+'.mock';
const check=(getToken=async()=>token(),base=endpoint,signal=new AbortController().signal)=>
  adminUntil(base,'account','active',getToken,signal);

test('unsigned and standalone builds deny test routes and leave ordinary flows available',()=>{
 const snapshot=()=>React.useContext(AdminTools)?'visible':'hidden';
 assert.equal(renderToStaticMarkup(React.createElement(snapshot)),'hidden');
 for(const route of ['demo','welcome','membership'])assert.equal(testRoute(route),true);
 for(const route of ['home','settings','scan','albums','details','sending','viewer'])assert.equal(testRoute(route),false);
});
test('unknown, mismatched and expired sessions cannot request a grant',async t=>{
 const call=t.mock.method(globalThis,'fetch',async()=>Response.json(grant));
 for(const value of [null,'malformed',token({exp:0}),token({sub:'other'}),token({sid:'old'})]){
   assert.equal(await check(async()=>value),0);
 }
 assert.equal(await check(async()=>token(),'http://service.test'),0);
 assert.equal(await check(async()=>{throw Error('expired')}),0);
 assert.equal(call.mock.callCount(),0);
});
test('only an explicit positive response allows access and grants expire',async t=>{
 let response;
 const call=t.mock.method(globalThis,'fetch',async()=>response);
 for(const [status,payload] of [[401,true],[403,true],[500,true],[200,false],[200,'true'],[200,null]]){
   response=Response.json({...grant,admin:payload},{status});
   assert.equal(await check(),0);
 }
 for(const invalid of [{admin:true},{...grant,userId:'other'},{...grant,sessionId:'previous'}]){
   response=Response.json(invalid);
   assert.equal(await check(),0);
 }
 response=new Response('not json');
 assert.equal(await check(),0);
 response=Response.json(grant);
 const access=token();
 const until=await check(async()=>access);
 assert.ok(until>Date.now()&&until<=Date.now()+60_000);
 const [url,opts]=call.mock.calls.at(-1).arguments;
 assert.equal(url,endpoint+'/api/me/admin');
 assert.equal(opts.headers.Authorization,'Bearer '+access);
 assert.equal(opts.cache,'no-store');
 assert.equal(opts.redirect,'error');
 const exp=Math.floor(Date.now()/1000)+18;
 response=Response.json(grant);
 assert.equal(await check(async()=>token({exp})),exp*1000);
});
test('network failure or an old request that resolves after cancellation fails closed',async t=>{
 const controller=new AbortController();
 const call=t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
 assert.equal(await check(),0);
 call.mock.mockImplementation(async()=>{controller.abort();return Response.json(grant);});
 assert.equal(await check(undefined,endpoint,controller.signal),0);
});

test('signed-in Android and iOS collections never offer the sample, even to administrators',()=>{
  for(const platform of ['android','ios','web']){
    assert.equal(canPreviewCollection(false,platform),false);
    assert.equal(canPreviewCollection(true,platform),platform==='web');
  }
});
