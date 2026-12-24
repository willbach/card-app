import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAuthRoots} from '../src/lib/androidAuthRoots.ts';

test('new Android surfaces wait for the previous provider to unmount',async()=>{
  const roots=createAuthRoots(),a=Symbol(),b=Symbol(),c=Symbol();
  const closeA=roots.subscribe(a,()=>{});
  assert.ok(roots.active(a));
  roots.mounted(a);
  const closeB=roots.subscribe(b,()=>{});
  assert.ok(!roots.active(a)&&!roots.active(b));
  const closeC=roots.subscribe(c,()=>{});
  closeB();
  assert.ok(!roots.active(c));
  closeA();
  assert.ok(!roots.active(c));
  roots.released(a);
  await Promise.resolve();
  assert.ok(roots.active(c));
  roots.mounted(c);
  roots.released(a);
  assert.ok(roots.active(c));
  closeC();
  roots.released(c);
  assert.ok(!roots.active(c));
});

test('a transient surface can disappear before or after taking ownership',()=>{
  const roots=createAuthRoots(),a=Symbol(),b=Symbol();
  roots.subscribe(a,()=>{});
  roots.mounted(a);
  roots.subscribe(b,()=>{})();
  assert.ok(roots.active(a));
  const closeB=roots.subscribe(b,()=>{});
  roots.released(a);
  assert.ok(roots.active(b));
  roots.mounted(b);
  closeB();
  assert.ok(!roots.active(a));
  roots.released(b);
  assert.ok(roots.active(a));
});
