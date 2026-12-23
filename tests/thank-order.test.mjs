import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingOrder} from '../src/fold/thankOrder.ts';
import {activeReminders,activeNotes,markReminder} from '../src/fold/senders.ts';
import {thankDue} from '../src/fold/planner.ts';

const today=new Date(2027,0,10,10);
const hour=h=>new Date(2027,0,10,h);
const remind=(id,date,laterAt)=>({id,date,laterAt});
const shared=(id,date,laterAt)=>({id,sender:id,thank:true,thanked:false,
  thankReminder:date?remind(id,date,laterAt):undefined});
const sort=(cards,thankRows=[],time='09:00')=>pendingOrder(cards,{today,time,thankRows},activeReminders,thankDue);

test('nearest upcoming first, then oldest overdue, then undated in existing order',()=>{
  const cards=[shared('none'),shared('tomorrow','2027-01-11'),shared('past','2027-01-10'),
    shared('older','2026-12-29'),shared('today','2027-01-10',+hour(13)),
    shared('at noon','2027-01-10',+hour(12)),shared('blank',''),shared('next month','2027-02-01')];
  const order=sort(cards);
  assert.deepEqual(order.cards.map(c=>c.id),['past','at noon','today','tomorrow','next month','older','none','blank']);
  assert.deepEqual([...order.overdue].sort(),['older']);
  assert.equal(cards[0].id,'none');
  const atDue=sort(cards,[],'10:00');
  assert.equal(atDue.cards[0].id,'past');
  assert(!atDue.overdue.has('past'));
});
test('uses server snoozes, ignores stale dates and honors a newer local snooze',()=>{
  const cards=[shared('first','2027-01-10'),shared('second','2027-01-10',+hour(16)),shared('third','2027-01-11')];
  const alerts=[
    {note:cards[0].thankReminder,due:hour(14)},
    {note:cards[1].thankReminder,due:hour(11)},
    {note:remind('third','2027-01-09'),due:hour(82)},
  ];
  assert.deepEqual(sort(cards,alerts).cards.map(c=>c.id),['first','second','third']);
  assert.equal(sort(cards,alerts).overdue.size,0);
  assert.equal(sort([cards[2],shared('later','2027-01-12')],alerts).cards[0].id,'third');
});
test('the first unsent reminder orders a group without moving drafts or hiding overdue notes',()=>{
  const group={...shared('group','2027-01-11'),sender:'Ben',additionalSenders:['Jo','Kate','Sue'],
    thankMode:'individual',individualNotes:[
      {name:'Ben',sent:true,thankReminder:remind('ben','2027-01-10',+hour(11))},
      {name:'Jo',sent:false,thankReminder:remind('jo','2027-01-08')},
      {name:'Kate',sent:false,thankReminder:remind('kate','2027-01-13')},
      {name:'Sue',sent:false,draft:'Hello'}]};
  const earlier=shared('earlier','2027-01-12');
  const order=sort([group,earlier]);
  assert.deepEqual(order.cards,[earlier,group]);
  assert.deepEqual([...order.overdue],['jo']);
  assert.deepEqual(activeNotes(group).sort(order.compareNotes).map(n=>n.name),['Kate','Jo','Sue','Ben']);
  const marked=markReminder(group,'kate');
  assert.deepEqual(sort([marked,shared('old','2027-01-09'),earlier]).cards.map(c=>c.id),['earlier','group','old']);
  assert.equal(group.individualNotes[3].draft,'Hello');
});
