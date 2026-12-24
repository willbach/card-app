import {artworkAlbums,creditArtists,childMemories} from '../src/fold/artwork.ts';
import {ApiError} from '../src/lib/userErrors.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DraftBook} from '../src/fold/draftBook.ts';
const id=()=>crypto.randomUUID();
const photo={uri:'data:image/jpeg;base64,'+readFileSync(new URL('../assets/fold/sophie.jpg',import.meta.url)).toString('base64'),width:537,height:716};
const card={id:id(),images:[photo],title:'One',sender:'Ana',albums:['album-a']};
const snapshot=()=>({schema:1,albums:[],completed:[card],state:{
  batch:true,stage:'lens',format:'folded',count:1,queue:[],position:0,index:1,
  faces:[{original:photo,turns:2,label:'Front',extra:false}],pending:{original:photo,confirmed:false}
}});
test('memory-only snapshots retain corrections and discard clears the draft',async()=>{
  const book=new DraftBook(id);
  const local=snapshot();
  const key=id();
  book.put(key,local);
  assert.equal(book.entries.get(key).status,'session');
  assert.equal((await book.open(key)).state.faces[0].turns,2);
  await book.discard(key);
  assert.equal(book.entries.size,0);
});
test('new edits during upload win, errors can retry, stale changes never overwrite',async()=>{
  const key=id();
  let attempts=0,uploaded=0,last;
  const book=new DraftBook(id,async(path,method,body)=>{
    if(path.includes('/images/')){uploaded++;return {};}
    if(!method)return {payload:{mutation:'other'}};
    assert.equal(JSON.stringify(body).includes('data:image/'),false);
    attempts++;
    if(attempts===1)book.put(key,{...snapshot(),state:{...snapshot().state,index:2}});
    if(attempts===2)throw Error('offline');
    if(attempts===4)throw new ApiError(409);
    last=body;
    return {version:attempts};
  });
  book.put(key,snapshot());await book.flush(key);
  assert.equal(book.entries.get(key).status,'error');
  await book.flush(key);
  assert.equal(last.payload.snapshot.state.index,2);
  assert.equal(last.version,1);assert.equal(uploaded,1);
  book.put(key,snapshot());await book.flush(key);
  assert.equal(book.entries.get(key).status,'conflict');
});
test('actual local Worker roundtrip and discarding a batch preserves its earlier completed card',async t=>{
  const {draftWorker}=await import('../api/tests/draft-worker.mjs');
  const {mf}=await draftWorker();
  t.after(()=>mf.dispose());
  const request=async(path,method='GET',body)=>{
    const image=path.includes('/images/');
    const response=await mf.dispatchFetch('http://local/api/drafts'+path,{method,headers:{
      'test-user':'test-account','Content-Type':image?'image/jpeg':'application/json'},
      body:image?body:JSON.stringify(body)});
    if(!response.ok)throw new ApiError(response.status);
    return image&&method==='GET'?response.arrayBuffer():response.json();
  };
  const key=id(),book=new DraftBook(id,request);
  try{
    book.put(key,snapshot());await book.flush(key);
    assert.equal(book.entries.get(key).status,'saved');
    const remote=new DraftBook(id,request);
    await remote.list();
    assert.deepEqual(await remote.open(key),JSON.parse(JSON.stringify(snapshot())));
    await remote.discard(key);
    const latest=new DraftBook(id,request);
    await latest.list();
    assert.equal(latest.entries.get(key).summary.kind,'completed');
    assert.deepEqual((await latest.open(key)).completed,[card]);
    await latest.remove(key);
    const gone=new DraftBook(id,request);await gone.list();assert(!gone.entries.has(key));
  }finally{
    const row=(await request('')).drafts.find(item=>item.id===key);
    if(row)await request('/'+key+'?version='+row.version,'DELETE');
  }
});
test('Save & exit waits for edits made during an upload and remains open on failure',async()=>{
  const key=id();
  let unblock,attempts=0,last;
  const book=new DraftBook(id,async(path,method,body)=>{
    if(path.includes('/images/'))return {};
    attempts++;
    if(attempts===1)await new Promise(resolve=>{unblock=resolve;});
    if(attempts===2)throw Error('offline');
    last=body.payload.snapshot.state.index;
    return {version:body.version+1};
  });
  book.put(key,snapshot());
  const first=book.flush(key);
  await new Promise(resolve=>setImmediate(resolve));
  book.put(key,{...snapshot(),state:{...snapshot().state,index:2}});
  const confirmed=book.confirm(key);
  unblock();
  await first;
  assert.equal(await confirmed,false);
  assert.equal(book.entries.get(key).status,'error');
  assert.equal(await book.confirm(key),true);
  assert.equal(last,2);
  assert.equal(book.entries.get(key).version,2);
});
test('offline preview confirms only session storage',async()=>{
  const book=new DraftBook(id);
  const key=id();
  assert.equal(await book.confirm(key),false);
  book.put(key,snapshot());
  assert.equal(await book.confirm(key),true);
  assert.equal(book.entries.get(key).status,'session');
  assert.equal(book.cloud,false);
});
test('library progressively opens completed and partial batches, ignoring queued cards and duplicate IDs',async()=>{
  const ready={schema:1,completed:[{...card,images:[]}],albums:[]};
  const partial={...snapshot(),completed:ready.completed};
  partial.state.faces=[];partial.state.pending=null;
  partial.state.queue=[{...card,id:'unconfirmed',images:[]}];
  const listing=(kind,index)=>({id:kind,version:1,updatedAt:index,summary:{kind,title:'Scan',subtitle:'Photos',cards:1}});
  const rows=[listing('completed',3),listing('batch',2),listing('catalog',1)];
  const catalog={schema:1,completed:[],catalog:[['kid','Rosa']],albums:[['a',{title:'Empty album',children:['kid']},[['kid','Rosa']]]]};
  let unblock;
  const book=new DraftBook(id,async path=>{
    if(!path)return {drafts:rows};
    if(path==='/batch')await new Promise(r=>{unblock=r;});
    return {...rows.find(row=>'/'+row.id===path),imageIds:[],payload:{snapshot:path==='/batch'?partial:path==='/catalog'?catalog:ready}};
  });
  const pending=book.list();await new Promise(r=>setImmediate(r));
  const first=book.takeIncoming();
  assert.equal(first.snapshots[0].albums[0][1].title,'Empty album');
  assert.equal(first.cards[0].id,card.id);
  assert.equal(book.catalogReady,false);
  unblock();await pending;
  assert.equal(book.catalogReady,true);
  assert.deepEqual(book.takeIncoming().cards.map(c=>c.id),[card.id]);
  assert.equal(book.entries.get('batch').local.state.queue.length,1);
});
test('failed album catalog is not writable before a successful retry',async()=>{
  const row={id:'foldkeep-albums-v1',summary:{kind:'catalog',title:'Albums',subtitle:'',cards:0},version:4,updatedAt:1};
  let offline=true;
  const book=new DraftBook(id,async path=>{
    if(!path)return {drafts:[row]};
    if(offline)throw Error('offline');
    return {...row,imageIds:[],payload:{snapshot:{schema:1,albums:[],catalog:[],completed:[]}}};
  });
  await book.list();
  assert.equal(book.catalogReady,false);
  assert.equal(book.entries.get(row.id).status,'loadError');
  offline=false;await book.list();
  assert.equal(book.catalogReady,true);
  assert.equal(book.entries.get(row.id).version,4);
});

async function localTransport(t){
  const {draftWorker}=await import('../api/tests/draft-worker.mjs');
  const {mf}=await draftWorker();
  t.after(()=>mf.dispose());
  const request=async(path,method='GET',body)=>{
    const image=path.includes('/images/');
    const response=await mf.dispatchFetch('http://local/api/drafts'+path,{method,headers:{
      'test-user':'test-account','Content-Type':image?'image/jpeg':'application/json'},
      body:image?body:JSON.stringify(body)});
    if(!response.ok)throw new ApiError(response.status);
    return image&&method==='GET'?response.arrayBuffer():response.json();
  };
  return request;
}

test('artwork, extra views, edits and child dates survive a fresh Worker client',async t=>{
  const request=await localTransport(t);
  const book=new DraftBook(id,request);
  const piece={...card,format:'artwork',artistId:'child-one',artist:'First',medium:'Crayon',date:'2026-03-04',
    images:[{...photo,width:1536,height:1024,uri:'data:image/jpeg;base64,'+readFileSync(new URL('../assets/fold/rainbow.jpg',import.meta.url)).toString('base64')},photo],
    faceLabels:['Artwork','Detail 1']};
  const key=id(),catalog='foldkeep-albums-v1';
  const profiles={schema:1,childAlbums:true,birthdays:[['child-one','2020-03-01']],catalog:[['child-one','First'],['child-two','Second']],albums:[],completed:[]};
  book.put(catalog,profiles);
  book.put(key,{schema:1,completed:[piece],albums:[]});
  assert.equal(await book.confirm(catalog),true);
  assert.equal(await book.confirm(key),true);
  const artists=[{id:'child-one',name:'First'},{id:'child-two',name:'Second'},{name:'Gran'}];
  const shared=artworkAlbums(creditArtists({...piece,title:'Rainbow',favorite:true,memory:'First drawing',
    albums:['First drawings']},artists),new Map(),new Map(profiles.catalog),id);
  book.updateSaved(shared.card,false,shared.created);
  assert.equal(await book.confirm(key),true);
  const fresh=new DraftBook(id,request);
  await fresh.list();
  assert.deepEqual(await fresh.open(catalog),profiles);
  const reopened=await fresh.open(key);
  const saved=reopened.completed[0];
  assert.deepEqual(reopened.albums,shared.created);
  assert.equal(saved.album,shared.created[0][0]);
  assert.deepEqual(reopened.albums[0][1].children,['child-one','child-two']);
  assert.equal(saved.format,'artwork');
  assert.equal(saved.title,'Rainbow');
  assert.equal(saved.favorite,true);
  assert.deepEqual(saved.artists,artists);
  assert.equal(saved.artist,'First & Second & Gran');
  assert.equal(saved.artistId,undefined);
  for(const id of ['child-one','child-two'])assert.deepEqual(childMemories([saved],id),[saved]);
  assert.equal(saved.medium,piece.medium);
  assert.equal(saved.memory,'First drawing');
  assert.equal(saved.images.length,2);
  assert.equal(saved.images[0].width,1536);
  assert.ok(saved.images[0].uri===piece.images[0].uri);
});

test('temporary catalog read failure recovers without a restart or replaying writes',async()=>{
  const row={id:'foldkeep-albums-v1',summary:{kind:'catalog',title:'Albums',subtitle:'',cards:0},version:3,updatedAt:1};
  const data={schema:1,albums:[],catalog:[['a','Mia']],completed:[],people:{groups:['School'],rows:[]}};
  let reads=0;
  const book=new DraftBook(id,async(path,method='GET')=>{
    assert.equal(method,'GET');
    if(!path)return {drafts:[row]};
    if(++reads===1)throw new ApiError(503);
    return {...row,imageIds:[],payload:{snapshot:data}};
  });
  await book.list();
  assert.equal(reads,2);
  assert.equal(book.catalogReady,true);
  assert.deepEqual(book.takeIncoming().snapshots,[data]);
});

test('scan edits persist the new fold and faces across details changes and a cold reopen',async t=>{
  const request=await localTransport(t);
  const key=id(),book=new DraftBook(id,request);
  const front={...card,format:'photo',faceLabels:['Front'],gift:'Flowers'};
  const batch=snapshot();
  book.put(key,{...batch,completed:[front]});
  assert.equal(await book.confirm(key),true);
  const scans={format:'top',images:[photo,{...photo,width:600},{...photo,width:601}],
    faceLabels:['Front','Inside top','Inside bottom']};
  book.updatePhotos({...front,...scans,gift:'stale'});
  assert.equal(await book.confirm(key),true);
  assert.equal(book.entries.get(key).local.completed[0].gift,front.gift);
  book.updateSaved({...front,title:'Renamed'});
  assert.equal(await book.confirm(key),true);
  const fresh=new DraftBook(id,request);
  await fresh.list();
  const restored=await fresh.open(key);
  assert.deepEqual(restored.completed,[{...front,...scans,title:'Renamed'}]);
  assert.deepEqual(restored.state,batch.state);
});

test('collection auth failure waits for an explicit retry and coalesces foreground reads',async()=>{
  let reads=0,release;
  const book=new DraftBook(id,async(path,method='GET')=>{
    assert.equal(method,'GET');
    assert.equal(path,'');
    if(++reads===1)throw new ApiError(401);
    await new Promise(resolve=>{release=resolve;});
    return {drafts:[]};
  });
  await book.list();
  assert.equal(reads,1);
  assert.equal(book.listStatus,401);
  assert.equal(book.listError,true);
  assert.equal(book.catalogReady,false);
  const retry=book.list();
  await book.list();
  assert.equal(reads,2);
  release();
  await retry;
  assert.equal(book.listStatus,undefined);
  assert.equal(book.listError,false);
  assert.equal(book.catalogReady,true);
});

test('collection retries a temporary token provider outage just once',async()=>{
  let reads=0;
  const book=new DraftBook(id,async()=>{
    reads++;
    throw new ApiError(0);
  });
  await book.list();
  assert.equal(reads,2);
  assert.equal(book.listError,true);
  assert.equal(book.catalogReady,false);
});

test('completed scan confirmation only starts on cloud acknowledgement and stays out of stored snapshots',async()=>{
  for(const size of [1,3]){
    const completed=Array.from({length:size},()=>({...card,id:id()}));
    const key=id(),data={schema:1,completed,albums:[]};
    let offline=true,manifest;
    const book=new DraftBook(id,async(path,method,body)=>{
      if(path.includes('/images/'))return {};
      if(offline)throw Error('offline');
      manifest=body;
      return {version:body.version+1};
    });
    book.put(key,snapshot());
    const entry=book.entries.get(key);
    book.put(key,data);
    assert.equal(entry.confirmationUntil,undefined);
    await book.flush(key);
    assert.equal(entry.status,'error');
    assert.equal(entry.confirmationUntil,undefined);
    offline=false;
    const before=Date.now();
    book.retry(key);
    await entry.busy;
    assert.equal(entry.status,'saved');
    assert.ok(entry.confirmationUntil>=before+2500&&entry.confirmationUntil<=Date.now()+2500);
    assert.ok(!JSON.stringify(manifest).includes('confirmationUntil'));
    const until=entry.confirmationUntil;
    await book.flush(key);
    assert.equal(entry.confirmationUntil,until);
    book.put(key,data);
    assert.equal(entry.confirmationUntil,undefined);
    await book.flush(key);
    const remote=new DraftBook(id,async path=>path===''?{drafts:[{id:key,summary:manifest.summary,version:2,updatedAt:Date.now()}]}:
      path.includes('/images/')?new Uint8Array([0xff,0xd8,0xff]).buffer:{...manifest,id:key,updatedAt:Date.now(),version:2});
    await remote.list();
    assert.equal(remote.entries.get(key)?.status,'saved');
    assert.equal(remote.entries.get(key).confirmationUntil,undefined);
    const session=new DraftBook(id);
    session.put(key,data);
    assert.equal(session.entries.get(key)?.confirmationUntil,undefined);
  }
});

import {catalogId} from '../src/fold/draftBook.ts';
test('delete one card from a batch, its duplicate and notes, preserving shared images, drafts and albums',async t=>{
  const request=await localTransport(t);
  const a=id(),b=id(),book=new DraftBook(id,request);
  const reminder=id(),individual=id(),extra=id();
  const other={...card,id:id(),title:'Keep this one'};
  const secret={...photo,uri:photo.uri.slice(0,-12)+'AAAAAA=='};
  const removed={...card,thankReminder:{id:reminder,date:'2030-01-02'},images:[photo,secret]};
  const albums=[['album-a',{title:'Keep this album',children:[]},[]]];
  const catalog={schema:1,completed:[],catalog:[],albums,thankYous:[
    [card.id,{memory:'Deleted note',individualNotes:[{thankReminder:{id:individual}}]}],
    [other.id,{memory:'Kept note',individualNotes:[]}],
  ]};
  const data={...snapshot(),completed:[removed,other],albums:[...albums,['old',{title:'Deleted album',children:[]},[]]]};
  data.state.count=2;
  book.put(catalogId,catalog);book.put(a,data);book.put(b,{schema:1,completed:[removed],albums});
  for(const key of [catalogId,a,b])assert.ok(await book.confirm(key));
  const before=await request('/'+a);
  const shared=before.payload.snapshot.completed[1].images[0].$image;
  const next=new DraftBook(id,request);
  await next.list();
  assert.ok(await next.deleteCard(card.id,[extra]));
  assert.deepEqual(next.takeIncoming().cards.map(c=>c.id),[other.id]);
  assert.deepEqual((await request('/'+a)).imageIds,[shared]);
  await assert.rejects(request('/'+b),{status:404});
  const persisted=(await request('/'+catalogId)).payload.snapshot;
  assert.deepEqual(persisted.albums,albums);
  assert.deepEqual(persisted.thankYous,[catalog.thankYous[1]]);
  assert.deepEqual(new Set(persisted.retiredReminders),new Set([reminder,individual,extra]));
  // A stale autosave containing the original card and notes cannot bring them back.
  next.put(a,data);
  next.put(catalogId,{...catalog,albums});
  await next.confirm(a);await next.confirm(catalogId);
  const fresh=new DraftBook(id,request);
  await fresh.list();
  assert.deepEqual(fresh.retiredReminders,new Set([reminder,individual,extra]));
  assert.deepEqual(fresh.takeIncoming().cards.map(c=>c.id),[other.id]);
  const kept=await fresh.open(a);
  assert.equal(kept.state.count,1);
  assert.equal(kept.state.index,1);
  assert.equal(kept.state.faces[0].original.uri,photo.uri);
  assert.equal(kept.completed[0].images[0].uri,photo.uri);
  assert.deepEqual((await fresh.open(catalogId)).thankYous,[catalog.thankYous[1]]);
  assert.ok(await fresh.deleteCard(other.id));
  const reopened=new DraftBook(id,request);
  await reopened.list();
  assert.equal((await reopened.open(a)).state.count,0);
  assert.equal((await reopened.open(a)).state.pending.original.uri,photo.uri);
});

test('failed or conflicting catalog deletion cannot enter the autosave queue, interrupted cleanup resumes',async t=>{
  const request=await localTransport(t),key=id();
  let block='none';
  const client=new DraftBook(id,(path,method,body)=>{
    if(block==='delete'&&method==='DELETE')throw new Error('offline');
    if(block==='catalog'&&method==='PUT'&&path==='/'+catalogId)throw new Error('offline');
    return request(path,method,body);
  });
  const catalog={schema:1,completed:[],catalog:[],albums:[]};
  client.put(key,{schema:1,completed:[card],albums:[]});
  client.put(catalogId,catalog);
  await client.confirm(key);await client.confirm(catalogId);
  await client.list();
  block='catalog';
  assert.equal(await client.deleteCard(card.id),false);
  assert.equal(client.deletedCards.size,0);
  assert.equal(client.entries.get(catalogId).dirty,false);
  assert.equal((await client.open(key)).completed[0].id,card.id);
  block='none';
  const other=new DraftBook(id,request);
  await other.list();
  other.put(catalogId,{...catalog,childAlbums:true});
  await other.confirm(catalogId);
  assert.equal(await client.deleteCard(card.id),false);
  assert.equal(client.deletedCards.size,0);
  assert.equal((await request('/'+catalogId)).payload.snapshot.childAlbums,true);
  await client.list();
  block='delete';
  assert.ok(await client.deleteCard(card.id));
  assert.equal(client.entries.get(key).status,'removeError');
  assert.equal(client.entries.get(key).local,undefined);
  const fresh=new DraftBook(id,request);
  await fresh.list();
  assert.equal(fresh.takeIncoming().cards.length,0);
  assert.equal((await fresh.open(catalogId)).childAlbums,true);
  await assert.rejects(request('/'+key),{status:404});
});
