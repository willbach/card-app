// Requires the API dependencies as well as the app dependencies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {planSchema,project} from '../api/src/lib/reminderPlan.ts';
import {birthdays,blank,reminderSnapshot,restoreSnapshot,members,postpone} from '../src/fold/planner.ts';

function compare(membership,now,time='09:00'){
  const zone=Intl.DateTimeFormat().resolvedOptions().timeZone;
  const person={...blank('Mae'),month:'02',day:'29',lead:7,notes:'PRIVATE',address:'PRIVATE'};
  const record=reminderSnapshot({entries:[{person,memberships:[membership]}],enabled:true,time,
    defaults:[['Trip','2028-08-03']],custom:['Trip']});
  assert.ok(!record.includes('PRIVATE'));
  const server=planSchema.parse({...JSON.parse(record),version:1,zone});
  const events=project(server,+now).events;
  const row=members(restoreSnapshot(record).entries,membership.list,now,time)[0];
  assert.deepEqual(events,row.done||!row.alert?[]:[{id:membership.id,stamp:row.stamp,at:+row.alert.due}]);
  return row;
}
test('mobile and server use identical dates across leap birthdays and snoozes',()=>{
  const membership={id:'a',sent:'',list:birthdays};
  const day=new Date(2027,1,28,15);
  const initial=compare(membership,day);
  assert.equal(initial.stamp,'2027-2-29');
  const later=postpone(day,3,'11:45');
  const deferred={...membership,later:{at:+later,stamp:initial.stamp}};
  assert.equal(compare(deferred,new Date(2027,2,1)).stamp,initial.stamp);
  assert.equal(compare(deferred,new Date(2027,2,5)).alert.status,'Overdue');
  assert.equal(compare(deferred,new Date(2028,1,24)).stamp,'2028-2-29');
  assert.equal(compare(deferred,new Date(2029,0,1)).stamp,'2029-2-29');
  assert.equal(compare({...membership,sent:initial.stamp},day).done,true);
});
test('due time, DST, unset reminders and local-day snooze boundaries',()=>{
  const membership={id:'b',sent:'',list:'Trip',reminderDate:'2027-03-28'};
  assert.equal(compare(membership,new Date(2027,2,28,8,59)).alert.status,'Upcoming');
  assert.equal(compare(membership,new Date(2027,2,28,9)).alert.status,'Due today');
  compare(membership,new Date(2027,2,25),'01:30');
  compare({...membership,reminderDate:'2027-10-31'},new Date(2027,2,25),'01:30');
  compare({...membership,reminderDate:undefined},new Date(2027,2,25));
  assert.deepEqual(postpone(new Date(2027,5,4,23,30),0,'09:00'),new Date(2027,5,4,23,59));
  assert.deepEqual(postpone(new Date(2027,11,31,23),1,'09:00'),new Date(2028,0,1,9));
});
