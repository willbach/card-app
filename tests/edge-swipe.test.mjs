import {test} from 'node:test';
import assert from 'node:assert/strict';
import {isBackSwipe} from '../src/fold/edgeSwipe.ts';

const swipe=(translationX,translationY,velocityX)=>isBackSwipe({translationX,translationY,velocityX});
test('a deliberate drag or a quick right flick goes back',()=>{
  assert.equal(swipe(100,20,0),true);
  assert.equal(swipe(40,-8,700),true);
});
test('short, reversed, leftward and vertical drags stay on screen',()=>{
  assert.equal(swipe(20,0,800),false);
  assert.equal(swipe(40,0,0),false);
  assert.equal(swipe(85,10,-400),false);
  assert.equal(swipe(-120,0,-600),false);
  assert.equal(swipe(80,-100,800),false);
});
