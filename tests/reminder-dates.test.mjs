import test from 'node:test';
import assert from 'node:assert/strict';
import {activeDefault, validReminderDate, members, blank, validBirthday} from '../src/fold/planner.ts';

test('new reminder dates use local calendar days, including today at any hour',()=>{
  const early=new Date(2028,2,1,0,1);
  const late=new Date(2028,2,1,23,59);
  for(const now of [early,late]){
    for(const date of ['2028-03-01','2028-03-02',''])assert.ok(validReminderDate(date,'',now));
    for(const date of ['2028-02-29','2028-02-30','2028-03-00','2028-03','bad'])assert.ok(!validReminderDate(date,'',now));
    assert.equal(activeDefault('2028-02-29',now),'');
    assert.equal(activeDefault('2028-03-01',now),'2028-03-01');
  }
  assert.equal(activeDefault('2028-03-01',new Date(2028,2,2)),'');
});

test('overdue dates survive unrelated edits, but cannot move to another past date',()=>{
  const now=new Date(2028,2,1);
  const date='2028-02-29';
  assert.ok(validReminderDate(date,date,now));
  assert.ok(!validReminderDate('2028-02-28',date,now));
  assert.ok(validReminderDate('',date,now));
  const person={...blank('Alice'),day:'29',month:'2'};
  assert.ok(validBirthday(person));
  const memberships=[{id:'one',list:'Holiday',reminderDate:date,sent:''}];
  assert.equal(members([{person,memberships}],'Holiday',now)[0].alert.status,'Overdue');
});
