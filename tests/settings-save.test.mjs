import test from 'node:test';
import assert from 'node:assert/strict';
import {saveSettings} from '../src/fold/saveSettings.ts';
import {preferenceStore} from '../src/fold/preferenceStore.ts';
import {DraftBook,catalogId} from '../src/fold/draftBook.ts';

const yes=async()=>true;
const fail=async()=>{throw Error('offline')};
const ready={cloud:true,catalogReady:true,entries:new Map([[catalogId,{}]]),confirm:yes};
const save=(book=ready,prefs=yes,reminders=yes)=>saveSettings(book,catalogId,prefs,reminders);

test('confirmation checks each store and rejects partial, invalid and loading states',async()=>{
  assert.equal(await save(),'saved');
  assert.equal(await save({...ready,entries:new Map()}),'saved');
  assert.equal(await save({...ready,listing:true}),'loading');
  assert.equal(await save({...ready,catalogReady:false}),'catalog');
  assert.equal(await save({...ready,listError:true}),'catalog');
  assert.equal(await save({...ready,confirm:fail}),'catalog');
  assert.equal(await save(ready,fail),'preferences');
  assert.equal(await save(ready,yes,fail),'reminders');
  let flushed=false;
  assert.equal(await save({...ready,confirm:async()=>{flushed=true;return true}},yes,async()=>false),'reminders');
  assert(flushed);
  assert.equal(await save({...ready,cloud:false,confirm:fail}),'session');
});

test('a failed account write can be retried and checked without resetting another account',async()=>{
  const data=new Map();
  let offline=false,stale=false;
  const store=preferenceStore({
    getItem:async k=>stale?'{}':data.get(k),
    setItem:async(k,v)=>{if(offline)throw Error('offline');data.set(k,v)}
  },()=>{});
  store.attach('alice');
  offline=true;
  store.change({theme:2});
  assert.equal(await store.save(),false);
  offline=false;
  assert.equal(await store.save(),true);
  stale=true;
  assert.equal(await store.save(),false);
  stale=false;
  const pending=store.save();
  store.attach('bob');
  assert.equal(await pending,false);
  store.change({reduceMotion:true});
  assert.equal(await store.save(),true);
  assert.deepEqual([...data.values()].map(v=>JSON.parse(v).theme),[2,0]);
  store.attach();
  assert.equal(await store.save(),true);
  assert.equal(data.size,2);
});

test('awaits real draft catalog writes and retries a failed autosave',async()=>{
  let failed=true;
  const book=new DraftBook(()=>crypto.randomUUID(),async(path,method,payload)=>{
    if(!path)return {drafts:[]};
    assert.equal(method,'PUT');
    assert.equal(payload.payload.snapshot.childAlbums,true);
    if(failed)throw Error('offline');
    return {version:1,updatedAt:Date.now()};
  });
  await book.list();
  book.put(catalogId,{schema:1,albums:[],completed:[],catalog:[],childAlbums:true});
  assert.equal(await save(book),'catalog');
  failed=false;
  assert.equal(await save(book),'saved');
  assert.equal(book.entries.get(catalogId).status,'saved');
});
