import test from 'node:test';
import assert from 'node:assert/strict';
import {experiment,seenKey} from '../src/lib/onboardingExperiment.ts';

function fixture(){
  const data=new Map(),events=[];
  const storage={
    getItem:async k=>data.get(k)??null,
    setItem:async(k,v)=>{data.set(k,v)},
    removeItem:async k=>{data.delete(k)}
  };
  const make=(bit,preview=false,send=async(...e)=>{events.push(e)})=>
    experiment(storage,()=>bit+'0000000-0000-4000-8000-000000000000',send,preview);
  return {make,events,data};
}
const user={id:'owner',token:async()=>'session'};
test('same assignment across launches, one exposure and one completion',async()=>{
  for(const [bit,variant] of [['7','A'],['8','B']]){
    const {make,events}=fixture();
    const flow=make(bit);
    assert.equal(await flow.start(),variant);
    await flow.sync();
    assert.equal(events.length,0);
    await Promise.all([flow.sync(true),flow.sync(true)]);
    const next=make(bit==='7'?'8':'7');
    assert.equal(await next.start(),variant);
    await next.sync(false,user);
    await next.sync(false,user);
    assert.equal(await next.start(),'returning');
    assert.deepEqual(events.map(e=>e[0]),['shown','complete']);
    assert.equal(events[0][1],events[1][1]);
    assert.equal(events[1][2],'session');
  }
});
test('sandbox assigns automatically, stays stable, and resets after deletion without production events',async()=>{
  const {make,events,data}=fixture();
  data.set(seenKey,'1');
  const preview=make('a',true);
  assert.equal(await preview.start(),'B');
  assert.equal(await make('0',true).start(),'B');
  await preview.sync(true);
  await preview.sync(false,user);
  await preview.finish();
  assert.equal(await preview.start(),'returning');
  await preview.reset();
  assert.equal(await make('0',true).start(),'A');
  assert.equal(await make('a').start(),'returning');
  assert.deepEqual(events,[]);
});
test('offline events retry in order and cannot switch accounts',async()=>{
  const {make,events}=fixture();
  const flow=make('a',false,async()=>{throw Error('offline')});
  await flow.start();
  await flow.sync(true);
  await flow.sync(false,user);
  const reopened=make('0');
  await reopened.sync(false,{...user,id:'other'});
  assert.equal(events.length,0);
  await reopened.sync(false,user);
  assert.deepEqual(events.map(e=>e[0]),['shown','complete']);
});

test('only account creation receives the final progress indicator',async()=>{
  const {receiveTourMessage}=await import('../src/fold/tourMessage.ts');
  const results=[];
  const props={html:'',shown:()=>results.push('start'),done:step=>results.push(step)};
  for(const message of ['shown','account:999:#576849','account:10:#576849','login'])
    receiveTourMessage(message,props);
  assert.deepEqual(results,['start',{count:10,color:'#576849'},undefined]);
});

test('album choice transfers once, only to the session that completed onboarding',async()=>{
  const {receiveTourMessage,activateWithAlbumChoice,takeAlbumChoice}=await import('../src/fold/tourMessage.ts');
  for(const [suffix,enabled] of [['children',true],['own',false]]){
    let step;
    receiveTourMessage('account:9:#9e5259:'+suffix,{done:value=>{step=value;}});
    assert.equal(step.childAlbums,enabled);
    await activateWithAlbumChoice('first',step.childAlbums,async()=>{});
    assert.equal(takeAlbumChoice('other'),undefined);
    assert.equal(takeAlbumChoice('first'),enabled);
    assert.equal(takeAlbumChoice('first'),undefined);
  }
  await assert.rejects(activateWithAlbumChoice('failed',true,async()=>{throw Error('offline')}));
  assert.equal(takeAlbumChoice('failed'),undefined);
  await activateWithAlbumChoice('login',undefined,async()=>{});
  assert.equal(takeAlbumChoice('login'),undefined);
});

test('browser redirects keep the album preference private and apply it once',async()=>{
  const {albumReturnUrl,resumeAlbumChoice,takeAlbumChoice}=await import('../src/fold/tourMessage.ts');
  const data=new Map();
  const tab={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  for(const enabled of [true,false]){
    const url=new URL(albumReturnUrl('https://example.test',tab,enabled));
    assert.ok(!url.href.includes(String(enabled)));
    resumeAlbumChoice('web',url.searchParams.get('albumSetup'),tab);
    assert.equal(takeAlbumChoice('web'),enabled);
    assert.equal(data.size,0);
  }
});

test('only a six-digit promo reaches the final account step, including leading zeroes',async()=>{
  const {receiveTourMessage}=await import('../src/fold/tourMessage.ts');
  const results=[];
  const props={shown:()=>{},done:step=>results.push(step)};
  for(const code of ['12345','1234567','12A456','012345'])
    receiveTourMessage('promo:'+code+':account:10:#9e5259:children',props);
  receiveTourMessage('promo:012345:login',props);
  assert.deepEqual(results,[{promo:'012345',count:10,color:'#9e5259',childAlbums:true}]);
});

test('opening the example invokes only the reader, without completing onboarding',async()=>{
  const {receiveTourMessage}=await import('../src/fold/tourMessage.ts');
  const events=[];
  const props={openSample:()=>events.push('reader'),shown:()=>events.push('shown'),done:()=>events.push('done')};
  receiveTourMessage('sample',props);
  receiveTourMessage('sample:other',props);
  assert.deepEqual(events,['reader']);
});

test('sample hints can read the original tour after the account step without enrolling or tracking',async()=>{
  for(const [bit,variant] of [['1','A'],['e','B']]){
    const {make,events,data}=fixture();
    const flow=make(bit);
    assert.equal(await flow.assignment(),undefined);
    assert.equal(data.size,0);
    await flow.start();
    await flow.finish();
    const reopened=make('0');
    assert.equal(await reopened.start(),'returning');
    assert.equal(await reopened.assignment(),variant);
    assert.equal(await make('0',true).assignment(),undefined);
    assert.deepEqual(events,[]);
  }
});

test('sample child-profile choice stays with its account form and follows signup once',async()=>{
  const {openSampleAlbums,sampleAlbums,closeSampleAlbums,activateWithAlbumChoice,takeAlbumChoice}=await import('../src/fold/tourMessage.ts');
  for(const manualOff of [false,true]){
    const choice={enabled:true};
    openSampleAlbums(choice);
    assert.equal(sampleAlbums()?.enabled,true);
    if(manualOff)sampleAlbums().enabled=false;
    openSampleAlbums(choice);
    assert.equal(sampleAlbums()?.enabled,!manualOff);
    await activateWithAlbumChoice('signup',choice.enabled,async()=>closeSampleAlbums(choice),['First drawings']);
    assert.equal(sampleAlbums(),undefined);
    assert.equal(takeAlbumChoice('unrelated'),undefined);
    const starter=[];
    assert.equal(takeAlbumChoice('signup',names=>starter.push(...names)),!manualOff);
    assert.deepEqual(starter,['First drawings']);
    assert.equal(takeAlbumChoice('signup'),undefined);
  }
});

test('a later guest or skipped tour never inherits a child profile answer',async()=>{
  const {openSampleAlbums,sampleAlbums,closeSampleAlbums,activateWithAlbumChoice,takeAlbumChoice}=await import('../src/fold/tourMessage.ts');
  const first={enabled:true},skipped={};
  openSampleAlbums(first);
  openSampleAlbums(skipped);
  closeSampleAlbums(first);
  assert.equal(sampleAlbums(),skipped);
  assert.equal(sampleAlbums()?.enabled,undefined);
  closeSampleAlbums(skipped);
  assert.equal(sampleAlbums(),undefined);
  await activateWithAlbumChoice('ordinary',skipped.enabled,async()=>{});
  assert.equal(takeAlbumChoice('ordinary'),undefined);
});
