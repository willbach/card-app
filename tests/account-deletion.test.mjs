import test from 'node:test';
import assert from 'node:assert/strict';
import {finishDeletion} from '../src/lib/accountDeletion.ts';

test('only explicit acceptance ends a session or resets onboarding',async()=>{
  for (const response of [null,{}, {accepted:false}, {accepted:'true'},new Error('offline')]) {
    const calls=[];
    const result=await finishDeletion({
      notifyAccepted:()=>calls.push('alert'),
      request:async()=>{if(response instanceof Error)throw response;return response;},
      resetTour:async()=>{calls.push('reset');},
      signOut:async()=>{calls.push('signOut');},
    });
    assert.equal(result,'unconfirmed');
    assert.deepEqual(calls,[]);
  }
});

test('a sign-out retry never repeats the deletion request',async()=>{
  const calls=[];
  let offline=true;
  const actions={
    notifyAccepted:()=>calls.push('alert'),
    request:async()=>{calls.push('request');return {accepted:true};},
    resetTour:async()=>{calls.push('reset');throw Error('offline');},
    signOut:async options=>{calls.push(options);if(offline)throw Error('offline');},
  };
  assert.equal(await finishDeletion(actions),'retrySignOut');
  offline=false;
  assert.equal(await finishDeletion(actions,true),'signedOut');
  assert.deepEqual(calls,['request','reset',{deleted:true},'alert',{deleted:true}]);
});

test('accepted deletion starts sign-out even while the tour reset is waiting',async()=>{
  let signedOut=false;
  assert.equal(await finishDeletion({
    notifyAccepted:()=>{},
    request:async()=>({accepted:true}),
    resetTour:()=>new Promise(()=>{}),
    signOut:async options=>{signedOut=options.deleted;},
  }),'signedOut');
  assert.equal(signedOut,true);
});
