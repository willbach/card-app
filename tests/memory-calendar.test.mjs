import {test} from 'node:test';
import assert from 'node:assert/strict';
import {monthGrid,calendarDate,todayLabel} from '../src/fold/memoryCalendar.ts';
import {fullDate} from '../src/fold/artwork.ts';

test('Monday-first memory calendar includes historical dates and leap days',()=>{
  assert.equal(monthGrid(1900,2).at(-1),28);
  assert.equal(monthGrid(2000,2).at(-1),29);
  assert.equal(monthGrid(2024,1)[0],1);
  assert.equal(monthGrid(2023,1)[6],1);
  for(const year of [1000,1860,2024,2050,9999]){
    for(let month=1;month<=12;month++){
      for(const day of monthGrid(year,month).filter(Boolean)){
        assert.ok(fullDate(calendarDate(year,month,day)));
      }
    }
  }
});
test('Today uses the device calendar day, including just before and after midnight',()=>{
  for(const hour of [0,23])assert.equal(todayLabel(new Date(2027,0,3,hour,45)),'2027-01-03');
});
