import test from 'node:test';
import assert from 'node:assert/strict';
import {day,newer,releaseDue,reviewDue,updateDue} from '../src/fold/releasePolicy.ts';
test('notes on upgrades including patches, never on first install or downgrade',()=>{
  assert.equal(releaseDue(null,'1.0.0'),false);
  assert.equal(releaseDue('1.0','1.0.0'),false);
  assert.equal(releaseDue('1.0.0','1.0.1'),true);
  assert.equal(releaseDue('1.10','1.9'),false);
  assert.equal(newer('1.10','1.9.9'),true);
  assert.equal(newer('1.x','1.0'),false);
});
test('update cooldown applies across versions',()=>{
  assert.equal(updateDue(0,day),true);
  assert.equal(updateDue(day,32*day-1),false);
  assert.equal(updateDue(day,32*day),true);
});
test('native review waits for 50 opens, another version and 30 days',()=>{
  assert.equal(reviewDue(49,0,'','1',day),false);
  assert.equal(reviewDue(50,0,'','1',day),true);
  assert.equal(reviewDue(50,day,'1','1',60*day),false);
  assert.equal(reviewDue(50,day,'1','2',31*day-1),false);
  assert.equal(reviewDue(50,day,'1','2',31*day),true);
});
