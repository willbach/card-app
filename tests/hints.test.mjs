import test from 'node:test';
import assert from 'node:assert/strict';
import {hintHistory,spotlight} from '../src/fold/hintState.ts';

test('only displayed hints count, once per screen and account across restarts',async()=>{
  const keys=new Map();
  let writes=0;
  const store={getItem:async k=>keys.get(k)??null,setItem:async(k,v)=>{writes++;keys.set(k,v)}};
  const first=hintHistory(store);
  assert.equal(await first.unseen('demo','home'),true);
  assert.equal(await first.unseen('demo','home'),true);
  first.shown('demo','home');
  first.shown('demo','home');
  assert.equal(writes,1);
  const reopened=hintHistory(store);
  assert.equal(await reopened.unseen('demo','home'),false);
  assert.equal(await reopened.unseen('demo','cards'),true);
  assert.equal(await reopened.unseen('user1','home'),true);
  reopened.shown('user1','home');
  assert.equal(await reopened.unseen('user2','home'),true);
});

test('unavailable storage still gives one hint per session',async()=>{
  const offline=async()=>{throw Error('offline')};
  const hints=hintHistory({getItem:offline,setItem:offline});
  assert.equal(await hints.unseen('me','albums'),true);
  hints.shown('me','albums');
  assert.equal(await hints.unseen('me','albums'),false);
});

test('spotlight follows safe areas, centered tablet content and smaller screens',()=>{
  const frame={x:100,y:88,width:480,height:630};
  assert.deepEqual(spotlight(frame,{x:120,y:218,width:440,height:52}),
    {left:15,top:125,width:450,height:62});
  assert.deepEqual(spotlight(frame,{x:100,y:88,width:480,height:52}),
    {left:3,top:3,width:474,height:54});
  assert.equal(spotlight(frame,{x:140,y:900,width:340,height:50}),null);
  assert.equal(spotlight(frame,{x:140,y:116,width:0,height:50}),null);
});

test('replay restores only the demo card and scan walkthrough',async()=>{
  const keys=new Map([['foldkeep.hints.v1.demo.sample','1']]);
  const store={getItem:async k=>keys.get(k),setItem:async(k,v)=>keys.set(k,v),removeItem:async k=>keys.delete(k)};
  const hints=hintHistory(store);
  assert.equal(await hints.unseen('demo','sample'),true);
  for(const scope of ['demo','account'])for(const name of ['sample','turned','demoAdd','albums'])hints.shown(scope,name);
  await hints.resetWalkthrough();
  for(const history of [hints,hintHistory(store)]){
    for(const name of ['sample','turned','demoAdd']){
      assert.equal(await history.unseen('demo',name),true);
      assert.equal(await history.unseen('account',name),false);
    }
    assert.equal(await history.unseen('demo','albums'),false);
  }
});
