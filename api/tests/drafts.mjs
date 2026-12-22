import {strict as assert} from 'node:assert';
import {readFile} from 'node:fs/promises';
import {draftWorker} from './draft-worker.mjs';
const {mf,db,bucket}=await draftWorker();
try{
  const api=async(user,path,method='GET',body,expected=200)=>{
    const jpg=Buffer.isBuffer(body);
    const response=await mf.dispatchFetch('http://local/api/drafts'+path,{method,headers:{
      'test-user':user,'content-type':jpg?'image/jpeg':'application/json'},body:jpg?body:JSON.stringify(body)});
    const data=response.headers.get('content-type')?.includes('image/jpeg')?
      Buffer.from(await response.arrayBuffer()):await response.json();
    if(expected===null)return response.status;
    assert.equal(response.status,expected,method+' '+path+' '+JSON.stringify(data).slice(0,100));
    if(expected===200)assert.match(response.headers.get('cache-control'),/no-store/);
    return data;
  };
  const jpg=await readFile('../assets/fold/sophie.jpg');
  const other=await readFile('../assets/fold/note-sophie.jpg');
  const doc={version:0,imageIds:['photo'],summary:{kind:'batch',title:'Example'},
    payload:{snapshot:{schema:1,photo:{uri:null,$image:'photo'}}}};
  const pic='/first/images/photo';
  await api('a','/huge','PUT',{...doc,payload:{text:'A'.repeat(2*1024*1024)}},413);
  const largeBatch={...doc,payload:{},imageIds:Array.from({length:4000},(_,n)=>'image-'+n)};
  // Accepted shape, but none of these image IDs are staged.
  await api('a','/many','PUT',largeBatch,409);
  await api('a','/many','PUT',{...largeBatch,imageIds:[...largeBatch.imageIds,'oneMore']},413);
  await db.prepare("INSERT INTO scan_cleanup VALUES('elsewhere/private/other',0)").run();
  await api('','','GET',undefined,401);
  await api('',pic,'PUT',jpg,401);
  await api('a','/invalid.id','PUT',doc,400);
  await api('a',pic,'PUT',Buffer.from('bad'),400);
  await api('a',pic,'PUT',jpg);
  await api('a',pic,'PUT',jpg);
  await api('a',pic,'PUT',other,409);
  assert.deepEqual((await api('a','')).drafts,[]);
  await api('b','/first','PUT',doc,409);
  await api('a','/first','PUT',{...doc,payload:{uri:'file:///camera'}},400);
  await api('a','/first','PUT',{...doc,payload:{uri:null,$image:'fake'}},400);
  const first=await api('a','/first','PUT',doc);
  assert.equal(first.version,1);
  assert.deepEqual(await api('a','/first'),first);
  assert.deepEqual(await api('a',pic),jpg);
  assert.equal((await api('a','')).drafts[0].payload,undefined);
  await api('b','/first','GET',undefined,404);
  await api('b',pic,'GET',undefined,404);
  await api('b','/first?version=1','DELETE',undefined,409);
  await api('b',pic,'PUT',other);
  await api('b','/first','PUT',doc);
  assert.deepEqual(await api('b',pic),other);
  const changes=await Promise.all([1,2].map(n=>api('a','/first','PUT',
    {...doc,version:1,summary:{title:String(n)}},null)));
  assert.deepEqual(changes.sort(),[200,409]);
  await api('a','/first','PUT',{...doc,version:2,imageIds:['photo','missing']},409);
  assert.equal((await api('a','/first')).version,2);
  await api('a','/first?version=1','DELETE',undefined,409);
  await api('a','/abandoned/images/orphan','PUT',jpg);
  await api('a','/empty/images/orphan','PUT',jpg);
  await api('a','/empty?version=0','DELETE');
  await api('a','/empty/images/orphan','PUT',jpg,409);
  await api('a','/second','PUT',{version:0,imageIds:[],summary:{kind:'completed'},payload:{cards:[]}});
  assert.equal((await api('a','')).drafts.length,2);
  await mf.dispatchFetch('http://local/expire',{method:'POST'});
  await api('a','/abandoned/images/orphan','GET',undefined,404);
  assert.deepEqual(await api('a',pic),jpg);
  assert.equal((await api('a','/second')).summary.kind,'completed');
  assert.equal((await bucket.list()).objects.length,5);
  assert.equal((await (await mf.getR2Bucket('IMAGES')).list()).objects.length,0);
  for(const object of (await bucket.list()).objects){
    const res=await mf.dispatchFetch('http://local/api/uploads/images/a/'+object.key.split('/').pop());
    assert.equal(res.status,404);
  }
  await api('a','/first?version=2','DELETE');
  await api('a','/first?version=2','DELETE',undefined,404);
  await api('a','/first','PUT',doc,409);
  await api('a',pic,'GET',undefined,404);
  assert.deepEqual(await api('b',pic),other);
  assert.equal((await bucket.list()).objects.length,3);
  assert.equal(await db.prepare("SELECT object_key FROM scan_cleanup WHERE after_ms=0").first('object_key'),'elsewhere/private/other');
  const path='/foldkeep-albums-v1';
  const catalog=[['a','Mia'],['b','Leo']];
  const snapshot={schema:1,completed:[],catalog,childAlbums:true,
    albums:[['annual',{title:'Family cards',includeMe:true,
      children:['a','b'],design:{motif:'tree',color:'forest'}},catalog]],
    people:{groups:['Family','Friends','School'],rows:[['robin',{order:0,pinned:false,
      first:'Jamie',last:'Baker',groups:['School']}]]}};
  await api('a',path,'PUT',{version:0,imageIds:[],summary:{kind:'catalog',title:'Albums'},payload:{snapshot}});
  await api('b',path,'GET',undefined,404);
  assert.deepEqual((await api('a',path)).payload.snapshot,snapshot);
  await api('a',path+'?version=1','DELETE');
  console.log('Private scans passed: local D1/R2, image retries, staged uploads, races, completion, isolation and cleanup.');
} finally {await mf.dispose();}
