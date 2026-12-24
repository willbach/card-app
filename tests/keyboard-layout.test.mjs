import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldScroll,keyboardOverlap} from '../src/lib/keyboardLayout.ts';

test('Android subtracts just the remaining IME overlap, including partial resize and dismissal',()=>{
  assert.equal(keyboardOverlap(915,561),354);
  assert.equal(keyboardOverlap(600,561),39);
  assert.equal(keyboardOverlap(561,561),0);
  assert.equal(keyboardOverlap(525,561),0);
  assert.equal(keyboardOverlap(915),0);
  assert.equal(keyboardOverlap(0,561),0);
});

test('fields and the following action stay reachable in short and tall forms',()=>{
  for(const height of [72,140,270,440]){
    for(const input of [44,60,120,225].filter(n=>n<=height)){
      for(const top of [-120,0,20,140,500]){
        const end=top-fieldScroll(top,input,height);
        assert.ok(end>=0&&end+input<=height);
        if(height>=input+72)assert.ok(end+input+60<=height);
      }
    }
  }
  assert.equal(fieldScroll(100,50,400),0);
  assert.equal(fieldScroll(-20,260,150),0);
  assert.equal(fieldScroll(90,260,150),90);
});
