import test from 'node:test';
import assert from 'node:assert/strict';
import {planSchema,project} from '../api/src/lib/reminderPlan.ts';
import {reminderSnapshot,restoreSnapshot,localTime,localDay} from '../src/fold/planner.ts';
import {reconcileThanks,thankAlertMatches} from '../src/fold/thankAlerts.ts';
import {activeReminders,markReminder,allReminderIds} from '../src/fold/senders.ts';

const id=crypto.randomUUID(),other=crypto.randomUUID(),date='2030-07-14';
const known=new Set([id]);
const unseen={id:other,reminderDate:'2030-10-14'};
const now={id,reminderDate:date};
const later={...now,later:{at:Date.UTC(2030,7,8),stamp:'sent'}};
const plan={custom:[],defaults:[],entries:[],enabled:true,time:'11:05'};
const token={id,date,name:'PRIVATE'};
test('hydration merges only loaded cards, retains snoozes, and supports cancellation',()=>{
  const existing=[later,unseen];
  assert.equal(reconcileThanks(existing,new Set(),[]),existing);
  assert.equal(reconcileThanks(existing,known,[token]),existing);
  assert.deepEqual(reconcileThanks(existing,known,[]),[unseen]);
  assert.deepEqual(reconcileThanks(existing,known,[{id,date:'2031-02-01'}]),[{id,reminderDate:'2031-02-01'},unseen]);
  assert.deepEqual(JSON.parse(reminderSnapshot({...plan,thanks:reconcileThanks([now],known,[])})).thanks,[]);
});
test('thank-you sync projects opaque ids with shared local time and handles stale actions',()=>{
  const record=reminderSnapshot({...plan,thanks:[{...now,name:'PRIVATE',draft:'PRIVATE'}]});
  assert.equal(record.includes('PRIVATE'),false);
  assert.deepEqual(restoreSnapshot(record).thanks,[now]);
  const server=planSchema.parse({...JSON.parse(record),version:1,zone:Intl.DateTimeFormat().resolvedOptions().timeZone});
  const due=+localTime(localDay(date),plan.time);
  assert.equal(project(server,Date.now()).events[0].at,due);
  assert.equal(project({...server,thanks:[later]},Date.now()).events[0].at,later.later.at);
  const event={id,at:due,stamp:'sent'};
  assert.ok(thankAlertMatches(now,date,due,event));
  for(const patch of [{at:due-1},{id:other},{stamp:'old'}])assert.ok(!thankAlertMatches(now,date,due,{...event,...patch}));
  assert.ok(!thankAlertMatches(now,'2030-01-01',due,event));
});
test('marking just one recipient cancels only their pending notification',()=>{
  const card={sender:'One',additionalSenders:['Two'],thank:true,thankMode:'individual',individualNotes:[
    {name:'One',sent:false,thankReminder:{id,date}},{name:'Two',sent:false,thankReminder:{id:other,date:unseen.reminderDate}}]};
  const updated=markReminder(card,id);
  assert.deepEqual(reconcileThanks([now,unseen],new Set(allReminderIds(updated)),activeReminders(updated)),[unseen]);
  assert.deepEqual(reconcileThanks([now,unseen],new Set(allReminderIds(card)),activeReminders({...card,thank:false})),[]);
});

test('draft postponement applies at save and respects later server snoozes',async()=>{
  const {setReminderDate}=await import('../src/fold/senders.ts');
  const card={sender:'Anya',thank:true,thankReminder:{id,date}};
  const past=+localTime(localDay(date),'11:05');
  const edited=setReminderDate(card,undefined,date,()=>crypto.randomUUID,past+100000);
  assert.deepEqual(activeReminders(card).map(r=>r.laterAt),[undefined]);
  const alerts=reconcileThanks([now],known,activeReminders(edited));
  assert.equal(alerts[0].later.at,past+100000);
  const api=planSchema.parse({...JSON.parse(reminderSnapshot({...plan,thanks:alerts})),version:1,zone:'Europe/Lisbon'});
  assert.equal(project(api,Date.now()).events[0].at,past+100000);
  assert.deepEqual(reconcileThanks([later],known,activeReminders(edited)),[later]);
  const cleared=setReminderDate(edited,undefined,'',()=>crypto.randomUUID);
  assert.deepEqual(reconcileThanks(alerts,known,activeReminders(cleared)),[]);
  const restored=setReminderDate(cleared,undefined,date,()=>crypto.randomUUID);
  const [reset]=reconcileThanks([later],known,activeReminders(restored));
  assert.notEqual(reset.id,id);
  assert.equal(reset.later,undefined);
});

test('quick delays advance from a future reminder across month boundaries and DST',async()=>{
  const {delayReminder,thankDue}=await import('../src/fold/planner.ts');
  const today=new Date(2030,2,20,9);
  const future=new Date(2030,2,30,18,35);
  for(const days of [1,3,7]){
    const next=delayReminder(today,future,days,'09:00');
    assert.equal(+next,+new Date(2030,2,30+days,18,35));
    assert.equal(+delayReminder(today,new Date(2028,1,1),days,'12:00'),+new Date(2030,2,20+days,12));
  }
  const earlier=+new Date(2030,2,30,4);
  const minimum=+thankDue('2030-03-30','09:00',earlier);
  assert.equal(minimum,+new Date(2030,2,30,9));
  assert.equal(reconcileThanks([],known,[{id,date,laterAt:earlier,minimum}])[0].later.at,minimum);
});

test('deleting a card cancels shared, individual and snoozed alerts without changing another card or list',()=>{
  const removed={sender:'One',thank:true,additionalSenders:['Two'],thankReminder:{id,date},individualNotes:[
    {name:'One',sent:false,thankReminder:{id:crypto.randomUUID(),date}},
    {name:'Two',sent:false,thankReminder:{id:crypto.randomUUID(),date}}
  ]};
  const retired=new Set(allReminderIds(removed));
  assert.equal(retired.size,3);
  const old=[later,...removed.individualNotes.map(n=>({id:n.thankReminder.id,reminderDate:date})),unseen];
  const entries=[{person:{name:'One'},memberships:[{list:'Christmas 2030',id:crypto.randomUUID(),sent:'',reminderDate:'2030-12-01'}]}];
  for(const cards of [[removed],[{...removed,thankMode:'individual'}],[]]){
    // The scan may still be rendered, or already absent on a cold reopen.
    const thanks=reconcileThanks(old,new Set(),cards.flatMap(activeReminders),retired);
    assert.deepEqual(thanks,[unseen]);
    assert.equal(reconcileThanks(thanks,new Set(),[],retired),thanks);
    const snapshot=JSON.parse(reminderSnapshot({...plan,entries,thanks}));
    assert.deepEqual(snapshot.entries,entries);
    const server=planSchema.parse({...snapshot,version:1,zone:'Europe/Lisbon'});
    const {events}=project(server,Date.UTC(2030,0,1));
    assert.deepEqual(new Set(events.map(e=>e.id)),new Set([other,entries[0].memberships[0].id]));
  }
});
