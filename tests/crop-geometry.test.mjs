// Run with Node 22.18+ using node --test tests/crop-geometry.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {orient, resize, translate} from '../src/fold/cropGeometry.ts';

const original=[{x:.15,y:.09},{x:.85,y:.16},{x:.76,y:.87},{x:.09,y:.75}];
const width=420,height=300;
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8);

test('switching from locked ratio to two independent free corners preserves the locked edit',()=>{
  const locked=resize(original,0,120,75,width,height,true);
  assert.deepEqual(locked[2],original[2]);
  const scale=(locked[0].x-original[2].x)/(original[0].x-original[2].x);
  assert.ok(scale>0&&scale<1);
  for(let i=0;i<4;i++) for(const axis of ['x','y'])
    close(locked[i][axis]-original[2][axis],scale*(original[i][axis]-original[2][axis]));
  const first=resize(locked,1,326,52,width,height,false);
  assert.notDeepEqual(first[1],locked[1]);
  for(const i of [0,2,3])assert.deepEqual(first[i],locked[i]);
  const second=resize(first,3,121,176,width,height,false);
  assert.notDeepEqual(second[3],first[3]);
  for(const i of [0,1,2])assert.deepEqual(second[i],first[i]);
  assert.deepEqual(second[1],first[1]);
});

test('enlarging or translating never crosses the image boundary',()=>{
  for(const p of [resize(original,0,-200,-500,width,height,true),translate(original,5,-3)]) {
    for(const {x,y} of p)assert.ok(x>=0&&x<=1&&y>=0&&y<=1);
  }
});

test('the crease detector sees the same orientation as the displayed image',()=>{
  const data=new Uint8ClampedArray(new Uint32Array([1,2,3,4,5,6]).buffer);
  for(const [turns,expected] of [[0,[1,2,3,4,5,6]],[1,[4,1,5,2,6,3]],[2,[6,5,4,3,2,1]],[3,[3,6,2,5,1,4]]]){
    const view=orient(data,3,2,turns);
    assert.deepEqual(Array.from(new Uint32Array(view.data.buffer)),expected);
    assert.deepEqual([view.width,view.height],turns%2?[2,3]:[3,2]);
  }
});

import {sharedFold} from '../src/fold/cropGeometry.ts';
test('pairing requires two complementary inside pages',()=>{
  const rect=(x,y,w,h)=>[{x,y},{x:x+w,y},{x:x+w,y:y+h},{x,y:y+h}];
  const a=rect(.02,.05,.46,.9), b=rect(.49,.05,.49,.9);
  const pair=sharedFold(a,b,false);
  assert.deepEqual(pair[0][1],pair[1][0]);
  assert.deepEqual(pair[0][2],pair[1][3]);
  assert.ok(sharedFold(rect(.1,.05,.8,.44),rect(.1,.5,.8,.45),true));
  assert.equal(sharedFold(a,a,false),undefined);
  assert.equal(sharedFold(a,b,true),undefined);
  assert.equal(sharedFold(b,a,false),undefined);
  assert.equal(sharedFold(a,rect(.29,.05,.68,.9),false),undefined);
  assert.equal(sharedFold(a,rect(.49,.05,.09,.9),false),undefined);
  assert.equal(sharedFold(a,rect(.64,.05,.33,.9),false),undefined);
});
