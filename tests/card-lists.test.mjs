import test from 'node:test';
import assert from 'node:assert/strict';
import {blank,birthdays,putRecipient,importRecipients,matchGuestLists,reminderSnapshot,restoreSnapshot} from '../src/fold/planner.ts';
import {activateWithDemoScan,holdDemoScan,takeDemoRecipients,takeDemoScan} from '../src/fold/demoScan.ts';

const id=()=>crypto.randomUUID();
const person={...blank('Amy'),month:'02',day:'29',lead:7,address:'Private address',notes:'Private notes'};
const birthday={list:birthdays,person};
const holiday={list:'Christmas 2032',date:'2099-12-14',person};
const custom={list:'School',person};

test('a card sender reopens on all chosen lists after authenticated plan serialization',()=>{
  let entries=putRecipient([],birthday,id);
  const original=entries[0].memberships[0];
  original.sent='2031';
  original.later={at:1999999999999,stamp:'2032'};
  entries=putRecipient(entries,holiday,id);
  entries=putRecipient(entries,custom,id);
  entries=putRecipient(entries,{...birthday,person:{...person,name:' AMY '}},id);
  assert.equal(entries.length,1);
  const snapshot=reminderSnapshot({entries,custom:['School'],defaults:[],time:'09:00',enabled:true});
  assert.ok(!snapshot.includes('Private'));
  const [restored]=restoreSnapshot(snapshot).entries;
  assert.equal(restored.person.day,'29');
  assert.equal(restored.person.month,'02');
  assert.equal(restored.person.lead,7);
  assert.equal(restored.person.name,'AMY');
  assert.deepEqual(restored.memberships.map(m=>m.list),[birthdays,holiday.list,custom.list]);
  assert.equal(restored.memberships[1].reminderDate,holiday.date);
  assert.equal(restored.memberships[0].id,original.id);
  assert.equal(restored.memberships[0].sent,'2031');
  assert.deepEqual(restored.memberships[0].later,original.later);
});

test('reject incomplete birthdays and new past dates without replacing existing memberships',()=>{
  const existing=putRecipient([],birthday,id);
  assert.equal(putRecipient(existing,{...birthday,person:{...person,day:''}},id),undefined);
  assert.equal(putRecipient(existing,{...holiday,date:'2001-01-02'},id),undefined);
  assert.equal(existing[0].person.day,'29');
  assert.equal(existing[0].memberships.length,1);
});

test('explicit scan selections transfer once to the activating session, preserving account details',async()=>{
  const scan={schema:1,completed:[],albums:[]};
  holdDemoScan(scan,undefined,[birthday,holiday]);
  await activateWithDemoScan('mine',async()=>{});
  assert.deepEqual(takeDemoRecipients('other'),[]);
  assert.equal(takeDemoScan('mine'),scan);
  const edits=takeDemoRecipients('mine');
  assert.deepEqual(takeDemoRecipients('mine'),[]);
  const existing=putRecipient([],{...birthday,person:{...person,day:'05',address:'Existing'}},id);
  const merged=importRecipients(existing,edits,id);
  assert.equal(merged.length,1);
  assert.equal(merged[0].person.day,'05');
  assert.equal(merged[0].person.address,'Existing');
  assert.equal(merged[0].memberships.length,2);
  assert.equal(merged[0].memberships[0].id,existing[0].memberships[0].id);
  const [newPerson]=importRecipients([],edits,id);
  assert.equal(newPerson.person.day,'29');
  assert.equal(newPerson.person.notes,'');
  assert.equal(newPerson.memberships.length,2);
  holdDemoScan(scan,undefined,[birthday]);
  await assert.rejects(activateWithDemoScan('failed',async()=>{throw new Error('Cancel');}));
  assert.deepEqual(takeDemoRecipients('failed'),[]);
  holdDemoScan();
});

test('guest scan carries only selected custom lists and keeps list defaults separate from recipient dates',()=>{
  const friends={...custom,customDefault:'2099-12-01',date:'2099-12-07'};
  const other={...friends,list:' school ',person:blank('Beth'),date:''};
  const {resolved,created}=matchGuestLists([birthdays],[friends,other]);
  assert.deepEqual([...created],[['School','2099-12-01']]);
  const entries=importRecipients([],resolved,id);
  const reopened=restoreSnapshot(reminderSnapshot({entries,custom:[...created.keys()],defaults:[...created],time:'09:00',enabled:false}));
  assert.deepEqual(reopened.custom,['School']);
  assert.deepEqual(reopened.defaults,[['School','2099-12-01']]);
  assert.equal(reopened.entries[0].memberships[0].reminderDate,'2099-12-07');
  assert.equal(reopened.entries[1].memberships[0].list,'School');
  assert.equal(reopened.entries[1].memberships[0].reminderDate,undefined);
  const existing=matchGuestLists(['SCHOOL'],[friends]);
  assert.equal(existing.created.size,0);
  assert.equal(existing.resolved[0].list,'SCHOOL');
});
