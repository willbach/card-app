import {strict as assert} from 'node:assert';
import {generateKeyPairSync,sign,randomBytes,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {localPixel} from './pixel-local.mjs';

const keypair=()=>generateKeyPairSync('ec',{namedCurve:'prime256v1',publicKeyEncoding:{type:'spki',format:'der'}});
const sha=data=>createHash('sha256').update(data).digest('hex');
const device=keypair(), other=keypair();
let isAdmin=true,revoked=false,offline=false;
const secret=randomBytes(32).toString('hex'),token=randomBytes(32).toString('hex');
const mf=await localPixel(sha(device.publicKey),0,{secret,verify:async req=>{
 assert.equal(new URL(req.url).origin,'https://card-keeper.justinetien.com');
 if(offline)return new Response('Unavailable',{status:503});
 if(req.method==='GET'){
  assert.equal(new URL(req.url).pathname,'/api/me/admin');
  if(req.headers.get('authorization')!=='Bearer '+token)return new Response(null,{status:401});
  return Response.json({admin:isAdmin,userId:'testUser',sessionId:'testSession'});
 }
 assert.equal(new URL(req.url).pathname,'/api/me/recheck');
 assert.equal(req.headers.get('authorization'),'Bearer '+secret);
 assert.deepEqual(await req.json(),{userId:'testUser',sessionId:'testSession'});
 return Response.json({admin:isAdmin&&!revoked});
}});
try {
  const origin=(await mf.ready).origin;
  const path='/api/drafts', item=path+'/test', image=item+'/images/front';
  const request=async (url,options,code)=>{
    const res=await fetch(origin+url,options);
    const data=await res.arrayBuffer();
    assert.equal(res.status,code,(options.method??'GET')+' '+url+' '+Buffer.from(data).toString().slice(0,120));
    assert.match(res.headers.get('cache-control'),/no-store/);
    return Buffer.from(data);
  };
  function signed(url,method='GET',body,key=device,offset=0){
    const stamp=String(Math.floor(Date.now()/1000)+offset);
    const nonce=randomBytes(16).toString('hex');
    const data=[method,url,stamp,sha(body??''),nonce].join('\n');
    return {method,body,headers:{
      'Content-Type':Buffer.isBuffer(body)?'image/jpeg':'application/json',
      'X-Device-Public-Key':key.publicKey.toString('base64'),
      'X-Device-Timestamp':stamp,'X-Device-Nonce':nonce,
      'X-Device-Signature':sign('sha256',Buffer.from(data),key.privateKey).toString('base64')
    }};
  }
  await request(path,{},401);
  await request(path,signed(path,'GET',undefined,other),401);
  await request(path,signed(path,'GET',undefined,device,-601),401);
  const once=signed(path);
  await request(path,once,200);
  await request(path,once,401);
  await request(item,signed(path),401);
  const photo=await readFile('../assets/fold/sophie.jpg');
  await request(image,{...signed(image,'PUT',photo),body:Buffer.from('modified')},401);
  await request(image,signed(image,'PUT',photo),200);
  const manifest=JSON.stringify({version:0,imageIds:['front'],payload:{photo:{$image:'front',uri:null}},summary:{title:'Birthday'}});
  await request(item,signed(item,'PUT',manifest),200);
  assert.deepEqual(await request(image,signed(image),200),photo);
  await request(image,signed(image,'GET',undefined,other),401);
  await request('/api/uploads',signed('/api/uploads'),404);
  // Existing signed snapshots remain isolated from opt-in test material.
  const db=await mf.getD1Database('DB'),bucket=await mf.getR2Bucket('DRAFTS');
  const endpoint='/api/benchmarks',user=sha(device.publicKey);
  const readBench=async()=>JSON.parse(await request(endpoint,signed(endpoint),200));
  await request(endpoint,{},401);
  await request(endpoint,signed(endpoint),403);
  await db.prepare('INSERT INTO spread_access(owner) VALUES(?)').bind(user).run();
  await request(endpoint,signed(endpoint),404);
  const account='/api/account',approval=account+'/approve';
  const start=async (key=device)=>JSON.parse(await request(account,signed(account,'PUT',JSON.stringify({action:'start'}),key),200)).challenge;
  const state=async (key=device)=>JSON.parse(await request(account,signed(account,'GET',undefined,key),200));
  const login=async(challenge,status,origin='https://card-keeper.justinetien.com')=>request(approval,{method:'POST',
    headers:{origin,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({challenge})},status);
  assert.equal((await state()).admin,false);
  await request(account,{},401);
  const first=await start();
  await login(first,403,'https://example.org');
  isAdmin=false;await login(first,403);isAdmin=true;
  const next=await start();await login(first,400);await login(next,200);await login(next,400);
  assert.equal((await state()).admin,true);
  revoked=true;await request(endpoint,signed(endpoint),404);revoked=false;
  assert.equal((await state()).admin,false);
  await login(await start(other),200);assert.equal((await state(other)).admin,true);
  assert.equal((await state(other)).enrolled,false);
  await request(path,signed(path,'GET',undefined,other),401);
  await request(endpoint,signed(endpoint,'GET',undefined,other),401);
  await login(await start(),200);
  offline=true;await request(endpoint,signed(endpoint),503);await request(path,signed(path),200);offline=false;
  await request(account,signed(account,'DELETE'),204);
  await request(endpoint,signed(endpoint),404);
  const expired=await start();
  await db.prepare('UPDATE pixel_links SET expires=0 WHERE device=?').bind(user).run();
  await login(expired,400);
  await login(await start(),200);
  assert.equal((await readBench()).enabled,true);
  const pages=[[[0,0],[.5,0],[.5,1],[0,1]],[[.5,0],[1,0],[1,1],[.5,1]]].map(page=>page.map(([x,y])=>({x,y})));
  const geometry={schema:1,width:1080,height:720,format:'folded',turn:3,pages,auto:{method:'opencv',pages}};
  const sample=await readFile('../assets/fold/postcard-front.jpg');
  const packet=(epoch=1,g=geometry,photo=sample)=>{
    const header=Buffer.from(JSON.stringify({epoch,geometry:g})),size=Buffer.alloc(4);
    size.writeUInt32BE(header.length);
    return Buffer.concat([size,header,photo]);
  };
  const upload=(i,body,code=200)=>{
    const url=endpoint+'/images/'+String(i).padStart(32,'0');
    return request(url,signed(url,'PUT',body),code);
  };
  const change=async(action,epoch,code=200)=>{
    const body=JSON.stringify({action,epoch,change:randomBytes(16).toString('hex')});
    return JSON.parse(await request(endpoint,signed(endpoint,'PUT',body),code));
  };
  const stored=async()=> (await bucket.list({prefix:'benchmark/'})).objects;
  await upload(0,packet(1,{...geometry,sender:'Unwanted'}),400);
  await upload(0,packet(1,geometry,Buffer.concat([sample.subarray(0,2),Buffer.from('ffe10008457869660000','hex'),sample.subarray(2)])),400);
  for(let i=0;i<52;i++)await upload(i,packet());
  await upload(51,packet());
  assert.equal((await stored()).length,50);
  assert.equal((await readBench()).count,50);
  const oldest=await db.prepare('SELECT * FROM spread_examples ORDER BY rowid LIMIT 1').first();
  assert.equal(Number(oldest.example),2);
  assert.deepEqual(JSON.parse(oldest.geometry),geometry);
  assert.equal(oldest.expires-oldest.created,30*86400000);
  assert.deepEqual(Buffer.from(await (await bucket.get(oldest.object_key)).arrayBuffer()),sample);
  assert.equal((await change('disable',1)).enabled,false);
  await upload(52,packet(1),409);
  await upload(52,packet(2),409);
  assert.equal((await change('enable',2)).enabled,true);
  await db.prepare('UPDATE spread_examples SET expires=0 WHERE example=?').bind(oldest.example).run();
  const worker=await mf.getWorker();
  await worker.scheduled({scheduledTime:Date.now(),cron:'*/15 * * * *'});
  assert.equal((await stored()).length,49);
  assert.equal((await change('purge',3)).count,0);
  assert.equal((await stored()).length,0);
  await upload(53,packet(3),409);
  await upload(54,packet(4));
  assert.equal((await change('purge',4)).count,0);
  assert.deepEqual(await request(image,signed(image),200),photo);
  assert.equal(JSON.parse(await request(path,signed(path),200)).drafts.length,1);
  console.log('Benchmark isolation, enrollment, privacy, cap, expiry, generation and deletion passed.');
  const remove=item+'?version=1';
  await request(remove,signed(item,'DELETE'),401);
  await request(remove,signed(remove,'DELETE','invalid'),401);
  await request(remove,signed(remove,'DELETE',Buffer.alloc(0)),200);
  await request(remove,signed(remove,'DELETE'),404);
  await request(image,signed(image),404);
  console.log('Pixel passed: signed GET/PUT/DELETE, tampering, registration, expiry, replay, isolated routes.');
} finally {await mf.dispose();}
