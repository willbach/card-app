import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionTip,hintHistory,spotlight} from '../src/fold/hintState.ts';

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

test('each sample visit and replay restores all tips without touching saved account history',async()=>{
  const keys=new Map([['foldkeep.hints.v2.demo.turned','1'],['foldkeep.hints.v1.demo.cards','1']]);
  const store={getItem:async k=>keys.get(k),setItem:async(k,v)=>keys.set(k,v)};
  const account=hintHistory(store);
  const screens=['demoAdd','scan','cards','people','albums','viewer','sending','settings','thanks','details'];
  for(const name of screens)account.shown('account',name);
  const before=new Map(keys);
  for(const visit of [hintHistory(),hintHistory(),hintHistory()]){
    for(const name of screens){
      assert.equal(await visit.unseen('demo',name),true);
      visit.shown('demo',name);
      assert.equal(await visit.unseen('demo',name),false);
      assert.equal(await hintHistory(store).unseen('account',name),false);
    }
  }
  assert.deepEqual(keys,before);
});

test('sample Home immediately highlights + and the viewer is independent of page turns',async()=>{
  for(const visit of [hintHistory(),hintHistory()]){
    const flow=['home','viewer','home','scan','viewer'];
    const displayed=[];
    for(const screen of flow){
      const tip=collectionTip(screen,true);
      if(await visit.unseen('demo',tip)){
        displayed.push(tip);
        visit.shown('demo',tip);
      }
    }
    assert.deepEqual(displayed,['demoAdd','viewer','scan']);
  }
  assert.equal(collectionTip('home',false),'home');
});
