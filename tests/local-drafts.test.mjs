import test from 'node:test';
import assert from 'node:assert/strict';
import {localDrafts} from '../src/fold/localDrafts.ts';
import {holdDemoScan,readEditableScan,activateWithDemoScan,takeDemoScan} from '../src/fold/demoScan.ts';
import {DraftBook} from '../src/fold/draftBook.ts';

function storage(){
  const data=new Map();
  return {data,keys:async()=>[...data.keys()],get:async k=>data.get(k)??null,
    set:async(k,v)=>data.set(k,v),remove:async k=>data.delete(k)};
}
function fixture(){
  const index=storage(),files=storage();
  return {index,files,restart:()=>localDrafts(index,files,()=>crypto.randomUUID())};
}
const photo={uri:'data:image/jpeg;base64,abc',width:320,height:240};
function draft(id){
  return {id,data:{schema:1,completed:[],albums:[['a',{title:'Birthday cards'}]],state:{
    stage:'review',format:'folded',initialAlbum:'a',draft:{title:id,sender:'Sam'},
    faces:[{label:'Front',original:photo,turns:1,edit:{photo,points:[{x:0.2,y:0.3}]}}],
    queue:[],count:0,batch:false,
  }}};
}
test('saved drafts reopen in an offline scanner with original photos, crops, rotation and details',async()=>{
  const {restart,index,files}=fixture();
  const first=draft('first'),second=draft('second');
  await restart().save(first);
  await restart().save(second);
  assert.equal((await restart().list()).length,2);
  assert.ok([...index.data.values()].every(s=>!s.includes('base64')));
  const book=new DraftBook(()=>crypto.randomUUID());
  book.put(first.id,await restart().open(first.id));
  assert.deepEqual(await book.open(first.id),first.data);
  assert.equal(book.cloud,false);
  first.data.state.draft.title='Edited';
  await restart().save(first);
  assert.equal(files.data.size,2);
  assert.deepEqual(await restart().open(first.id),first.data);
  await restart().remove(first.id);
  assert.deepEqual(await restart().open(second.id),second.data);
  assert.equal(files.data.size,1);
});
test('failed photo and metadata writes both preserve the previous draft',async()=>{
  for(const field of ['index','files']){
    const f=fixture(),first=draft('first');
    await f.restart().save(first);
    f[field].set=async()=>{throw Error('Storage full');};
    await assert.rejects(f.restart().save({...draft('changed'),id:first.id}));
    assert.deepEqual(await f.restart().open(first.id),first.data);
    assert.equal(f.files.data.size,1);
  }
});
test('returning from sign-in saves editable work, and only the selected final scan transfers',async()=>{
  const {restart}=fixture(),first=draft('one'),other=draft('two');
  const final={schema:1,completed:[{id:'finished'}],albums:[]};
  await restart().save(other);
  holdDemoScan(final,first);
  await restart().save(readEditableScan());
  holdDemoScan();
  assert.equal(readEditableScan(),undefined);
  await activateWithDemoScan('unrelated',async()=>{});
  assert.equal(takeDemoScan('unrelated'),undefined);
  holdDemoScan(final,{id:first.id,data:await restart().open(first.id)});
  await assert.rejects(activateWithDemoScan('bad',async()=>{throw Error('cancel');}));
  assert.deepEqual(readEditableScan(),first);
  await activateWithDemoScan('new',async()=>{});
  let id;
  assert.equal(takeDemoScan('wrong',key=>{id=key;}),undefined);
  assert.equal(id,undefined);
  assert.deepEqual(takeDemoScan('new',key=>{id=key;}),final);
  assert.equal(id,first.id);
  await restart().remove(id);
  assert.deepEqual(await restart().open(other.id),other.data);
});
