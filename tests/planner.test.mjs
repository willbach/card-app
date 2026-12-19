import test from 'node:test';
import assert from 'node:assert/strict';
import { birthdays, blank, calendarEvent, christmas, localDay, members, sharedAddressChange } from '../src/fold/planner.ts';

test('one recipient has independent dates and sent status on each list', () => {
  const xmas = christmas(2027);
  const entry = {
    person: {...blank('Mae'), day:'3', month:'1', lead:7},
    memberships: [
      {list:birthdays, sent:''},
      {list:xmas, sent:'sent', reminderDate:'2027-12-10'},
      {list:'Graduation', sent:'', reminderDate:'2027-12-12'},
      {list:'Invitations', sent:''},
    ],
  };
  const row = list => members([entry],list,new Date(2027,11,12,22))[0];
  assert.equal(row('Invitations').alert,undefined);
  assert.equal(row('Graduation').alert.status,'Due today');
  assert.equal(row(xmas).alert.status,'Overdue');
  assert.equal(row(xmas).alert.birthday,undefined);
  assert.equal(row(xmas).done,true);
  assert.equal(row(birthdays).done,false);
  assert.deepEqual(row(birthdays).alert.due,new Date(2027,11,27));
  assert.deepEqual(row(birthdays).alert.birthday,new Date(2028,0,3));
  assert.equal(members([entry],christmas(2028),new Date()).length,0);
});

test('one-off reminders use the selected local day with no birthday inference', () => {
  assert.equal(localDay('2027-02-29'),undefined);
  assert.equal(localDay('2027-13-01'),undefined);
  assert.equal(localDay(''),undefined);
  const day=localDay('2028-02-29');
  const event=calendarEvent('Mae','Graduation',day);
  assert.deepEqual(event,{
    title:'Send a card to Mae · Graduation',
    startDate:new Date(2028,1,29,9),
    endDate:new Date(2028,1,29,9,15),
  });
  assert.equal(calendarEvent('Mae',birthdays,day).title,'Send a birthday card to Mae');
});

test('address confirmation includes a prospective list and excludes unchanged or unshared addresses', () => {
  const entry = {
    person:{...blank('Mae'),address:'34 Rose Street\nLisboa'},
    memberships:[{list:birthdays, sent:'2027-2-3'}],
  };
  assert.equal(sharedAddressChange(entry,birthdays,''),undefined);
  assert.equal(sharedAddressChange(entry,christmas(2027),' 34 Rose Street\nLisboa '),undefined);
  assert.equal(sharedAddressChange(undefined,christmas(2027),'New'),undefined);
  const lists=[birthdays,christmas(2027)];
  assert.deepEqual(sharedAddressChange(entry,christmas(2027),'New'),{
    name:'Mae', before:entry.person.address, after:'New', lists,
  });
  entry.memberships.push({list:christmas(2027),sent:'sent',reminderDate:'2027-12-10'});
  assert.deepEqual(sharedAddressChange(entry,christmas(2027),'  '),{
    name:'Mae', before:entry.person.address, after:'', lists,
  });
  entry.person.address='';
  assert.equal(sharedAddressChange(entry,birthdays,'New'),undefined);
});
