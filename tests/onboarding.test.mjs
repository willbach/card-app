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
  const make=(bit,manual=false,send=async(...e)=>{events.push(e)})=>
    experiment(storage,()=>bit+'0000000-0000-4000-8000-000000000000',send,manual);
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
test('manual walkthroughs and previous installs do not enter the experiment',async()=>{
  const {make,events,data}=fixture();
  const manual=make('a',true);
  assert.equal(await manual.start(),'choose');
  await manual.sync(true);
  await manual.sync(false,user);
  data.set(seenKey,'1');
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

test('profile names transfer once to the session that signed in, after matching existing names',async()=>{
  const {receiveTourMessage,activateWithProfiles,takeProfiles}=await import('../src/fold/tourMessage.ts');
  let step;
  receiveTourMessage('account:10:#9e5259:[" Sam ","sam","Jo  Lee","All albums","",false]',{
    html:'',shown:()=>{},done:value=>{step=value;}
  });
  assert.deepEqual(step.profiles,['Sam','Jo Lee']);
  await activateWithProfiles('first',step.profiles,async()=>{});
  assert.deepEqual(takeProfiles('first',['SAM']),['Jo Lee']);
  assert.deepEqual(takeProfiles('first',[]),[]);
  await activateWithProfiles('second',step.profiles,async()=>{});
  assert.deepEqual(takeProfiles('other',[]),[]);
  await assert.rejects(activateWithProfiles('failed',step.profiles,async()=>{throw Error('offline')}));
  assert.deepEqual(takeProfiles('failed',[]),[]);
});

test('browser redirects never put names in the URL or reuse a previous return',async()=>{
  const {profileReturnUrl,resumeProfiles,takeProfiles}=await import('../src/fold/tourMessage.ts');
  const data=new Map();
  const tab={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
  const redirect=()=>new URL(profileReturnUrl('https://example.test',tab,['Sam']));
  const url=redirect();
  assert.ok(!url.href.includes('Sam'));
  resumeProfiles('web',url.searchParams.get('profileSetup'),tab);
  assert.deepEqual(takeProfiles('web',[]),['Sam']);
  assert.equal(data.size,0);
  redirect();
  resumeProfiles('other',url.searchParams.get('profileSetup'),tab);
  assert.deepEqual(takeProfiles('other',[]),[]);
});
