import { strict as assert } from 'node:assert';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';
import { Hono } from 'hono';

// Use the same planner serialization as Expo, real Worker handlers and a
// disposable local D1 database. No user accounts, Expo or Cloudflare requests.
const compiled=await build({stdin:{contents:`
  export {default as reminders} from './src/routes/reminders';
  export {project} from './src/lib/reminderPlan';
  export {runReminders} from './src/lib/reminderPush';
  export {reminderSnapshot} from '../src/fold/planner';
`,resolveDir:process.cwd()},bundle:true,format:'esm',platform:'node',write:false});
const {reminders,project,runReminders,reminderSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response(null)}}',d1Databases:['DB']});
try {
  const DB=await mf.getD1Database('DB');
  const sql=await readFile('migrations/0002_reminders.sql','utf8');
  for(const statement of sql.replace(/--[^\n]*/g,'').trim().split(/;\s*(?=CREATE|$)/i).filter(Boolean)){
    await DB.prepare(statement).run();
  }
  const api=new Hono();
  // Inject the same post-Clerk context key that requireAuth checks.
  api.use('*',async(c,next)=>{c.set('userId',c.req.header('test-user'));await next()});
  api.route('/api/reminders',reminders);
  const request=async(user,method,body,code=200,path='')=>{
    const r=await api.request('/api/reminders'+path,{method,headers:{'test-user':user,'Content-Type':'application/json'},
      body:body?JSON.stringify(body):undefined},{DB});
    const result=await r.json();assert.equal(r.status,code,JSON.stringify(result));return result;
  };
  const token='ExpoPushToken[test-device_1]';
  const register=(uid,method='PUT',value=token)=>request(uid,method,{token:value},200,'/token');
  await request('','GET',null,401);
  await request('','PUT',{token},401,'/token');
  assert.equal(await request('a','GET'),null);
  const now=Date.now(),date=new Date(now-86400000).toISOString().slice(0,10);
  const mobile={enabled:true,time:'09:00',custom:['Our friends'],defaults:[['Our friends',date]],
    entries:[{person:{name:'Kai',address:'PRIVATE',notes:'PRIVATE',month:'02',day:'29',lead:7},
      memberships:[{list:'Our friends',sent:'',id:'m1',reminderDate:date}]}]};
  const snapshot=reminderSnapshot(mobile);
  assert(!snapshot.includes('PRIVATE'));
  const plan={...JSON.parse(snapshot),version:0,zone:'Europe/Lisbon'};
  const reject=structuredClone(plan);
  reject.entries[0].person.address='PRIVATE';
  await request('a','PUT',reject,400);
  await request('a','PUT',{...plan,zone:'Not/AZone'},400);
  await register('a');
  let saved=await request('a','PUT',plan);
  assert.equal(saved.version,1);
  await request('a','PUT',plan,409);
  assert.deepEqual(await request('a','GET'),saved);
  assert.equal(await request('b','GET'),null);
  const pushes=[];
  let mode='ok',receiptError=false;
  const provider=async(url,params)=>{
    const body=JSON.parse(params.body);
    if(url.endsWith('/getReceipts')){
      const data=Object.fromEntries(body.ids.map(id=>[id,receiptError?
        {status:'error',details:{error:'DeviceNotRegistered'}}:{status:'ok'}]));
      return Response.json({data});
    }
    assert(url.endsWith('/send'));
    pushes.push(...body);
    if(mode==='timeout')throw new Error('test timeout');
    return Response.json({data:body.map((_,i)=>mode==='ok'?
      {status:'ok',id:'ticket'+(pushes.length+i)}:{status:'error',details:{error:mode}})});
  };
  const tick=(t=now)=>runReminders({DB},t,provider);
  await Promise.all([tick(),tick()]);
  assert.equal(pushes.length,1);
  assert.equal(pushes[0].categoryId,'foldkeepcard');
  assert.equal(pushes[0].channelId,'foldkeepreminders');
  assert.equal(JSON.stringify(pushes).includes('Kai'),false);
  assert.deepEqual(pushes[0].data,{id:'m1',stamp:'sent',at:project(plan,now).events[0].at});
  await tick(now+16*60000);
  assert.equal(await DB.prepare('SELECT state FROM reminder_push').first('state'),'delivered');
  await register('a');
  saved=await request('a','PUT',saved);
  await tick();
  assert.equal(pushes.length,1,'no repeats on save, dismiss or registration');
  const setLater=async at=>{
    saved.entries[0].memberships[0].later={at,stamp:'sent'};
    saved=await request('a','PUT',saved);
  };
  await setLater(now+60000);
  await tick();
  assert.equal(pushes.length,1);
  await setLater(now+120000);
  await tick(now+60000);
  assert.equal(pushes.length,1,'replaced snooze must be cancelled');
  await tick(now+120000);
  assert.equal(pushes.length,2);
  await setLater(now+180000);
  saved.entries[0].memberships[0].sent='sent';
  saved=await request('a','PUT',saved);
  await tick(now+180000);assert.equal(pushes.length,2,'mark sent must cancel');
  saved.entries[0].memberships[0].sent='';
  saved.enabled=false;
  saved=await request('a','PUT',saved);
  await tick(now+180000);assert.equal(pushes.length,2,'opt out');
  saved.enabled=true;
  saved=await request('a','PUT',saved);
  mode='MessageRateExceeded';
  await tick(now+180000);assert.equal(pushes.length,3);
  mode='ok';
  await tick(now+240000);assert.equal(pushes.length,3,'retry backoff');
  await tick(now+300000);assert.equal(pushes.length,4,'retry explicit rejection');
  receiptError=true;
  await tick(now+3600000);
  const devices=()=>DB.prepare('SELECT count(*) n FROM reminder_devices').first('n');
  assert.equal(await devices(),0);
  await register('a');await register('b');await register('a','DELETE');
  assert.equal(await devices(),1);
  await tick(now+3600000);assert.equal(pushes.length,4,'ownership transfer');
  await register('a');
  mode='DeviceNotRegistered';
  await tick(now+3600000);assert.equal(await devices(),0);
  await register('a');mode='timeout';await tick(now+3600000);await tick(now+7200000);
  assert.equal(pushes.length,6,'ambiguous timeouts must not duplicate');
  await register('a','DELETE');assert.equal(await devices(),0);

  const birthday={...plan,zone:'America/New_York',
    entries:[{person:{name:'Test',month:'01',day:'3',lead:7},
      memberships:[{id:'m2',list:'Birthdays',sent:''}]}]};
  const Dec=Date.parse('2026-12-26T14:00:00Z');
  assert.deepEqual(project(birthday,Dec).events,[{id:'m2',stamp:'2027-1-3',at:Dec+86400000}]);
  const m=birthday.entries[0].memberships[0];
  m.later={stamp:'2027-1-3',at:Date.parse('2027-01-10T18:00Z')};
  assert.equal(project(birthday,Date.parse('2027-01-05')).events[0].at,m.later.at);
  delete m.later;
  m.sent='2027-1-3';assert.equal(project(birthday,Dec).events.length,0);
  m.sent='';birthday.entries[0].person={name:'Leap',month:'02',day:'29',lead:0};
  assert.equal(project(birthday,Dec).events[0].at,Date.parse('2027-02-28T14:00Z'));
  const dst={...plan,zone:'America/New_York',time:'02:30'};
  dst.entries[0].memberships[0].reminderDate='2027-03-14';
  assert.equal(project(dst,now).events[0].at,Date.parse('2027-03-14T07:30Z'));
  dst.entries[0].memberships[0].reminderDate='2027-11-07';dst.time='01:30';
  assert.equal(project(dst,now).events[0].at,Date.parse('2027-11-07T05:30Z'));
  await request('c','PUT',birthday);await register('c');mode='ok';
  const next=await DB.prepare('SELECT rollover_at FROM reminder_plans WHERE user_id=?').bind('c').first('rollover_at');
  await tick(next+1000);
  const renewed=await DB.prepare('SELECT rollover_at FROM reminder_plans WHERE user_id=?').bind('c').first('rollover_at');
  assert(renewed>next);
  assert.equal(pushes.length,6,'never dispatch expired birthdays after cold start');
  // The actual Expo serializer must keep thank-you content out of the plan.
  const thanksId=crypto.randomUUID();
  const thanks={id:thanksId,reminderDate:'2030-07-07',privateText:'PRIVATE'};
  const projected=reminderSnapshot({...mobile,entries:[],thanks:[thanks]});
  assert(!projected.includes('PRIVATE'));
  const notePlan={...JSON.parse(projected),version:0,zone:'Europe/Lisbon'};
  assert.deepEqual(notePlan.thanks,[{id:thanksId,reminderDate:'2030-07-07'}]);
  const firstAt=Date.parse('2030-07-07T08:00:00Z');
  assert.equal(project(notePlan,now).events[0].at,firstAt);
  for(const invalid of [{...thanks},{id:'a person',reminderDate:date},
    {id:thanksId,reminderDate:'2027-02-29'},
    {id:thanksId,reminderDate:date,later:{at:now,stamp:'2027-2-2'}}]){
    await request('notes','PUT',{...notePlan,thanks:[invalid]},400);
  }
  await request('notes','PUT',{...notePlan,entries:[{person:{name:'Kai'},
    memberships:[{list:'Trip',sent:'',id:thanksId}]}]},400);
  const {thanks:omitted,...legacy}=await request('notes','PUT',notePlan);
  await register('notes');
  let current=await request('notes','PUT',legacy);
  assert.deepEqual(current.thanks,omitted);
  const update=async thanks=>{current=await request('notes','PUT',{...current,thanks});};
  const moved={id:thanksId,reminderDate:'2030-07-08'},due=firstAt+86400000;
  await update([moved]);
  const start=pushes.length;
  await tick(firstAt);await tick(due-1);
  assert.equal(pushes.length,start);
  await Promise.all([tick(due),tick(due)]);
  assert.equal(pushes.length,start+1);
  const payload=pushes.at(-1);
  assert.equal(payload.categoryId,'foldkeepthanks');
  assert.equal(payload.body,'A little thank-you is due 💌');
  assert.deepEqual(payload.data,{id:thanksId,kind:'thanks',stamp:'sent',at:due});
  receiptError=false;
  await tick(due+16*60000);
  assert.equal(await DB.prepare('SELECT state FROM reminder_push WHERE entry_id=?').bind(thanksId).first('state'),'delivered');
  await update([{...moved,later:{stamp:'sent',at:due+3600000}}]);
  await tick(due+3600000);
  assert.equal(pushes.length,start+2);
  assert.equal(pushes.at(-1).data.at,due+3600000);
  await update([{...moved,later:{stamp:'sent',at:due+7200000}}]);
  await update([]);
  await tick(due+7200000);
  await update([moved]);
  await tick(due+7200001);
  assert.equal(pushes.length,start+2,'clearing cancels a snooze and reverting a date does not duplicate');
  await register('notes','DELETE');
  console.log('Reminder tests passed: planner, auth, local D1, cancellation, receipts, concurrency, retry, rollover and DST.');
} finally { await mf.dispose(); }
