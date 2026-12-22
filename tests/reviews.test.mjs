import test from 'node:test';
import assert from 'node:assert/strict';
import {loadReviews,tourDocument} from '../src/lib/onboardingReviews.ts';

test('skip reviews on network, server, or data errors',async t=>{
  const request=t.mock.method(globalThis,'fetch',async()=>{throw Error('offline')});
  assert.deepEqual(await loadReviews(''),[]);
  for(const response of [new Response('',{status:500}),new Response('invalid'),Response.json({reviews:[null,{quote:' '},{quote:'one'},{quote:'two'}]})]){
    request.mock.mockImplementation(async()=>response);
    assert.deepEqual(await loadReviews(''),[]);
  }
});

test('pass up to five quotes to the isolated document as text',async t=>{
  const quote='</script><script> $& " &';
  const reviews=Array.from({length:6},()=>({quote,author:'  ',other:1}));
  t.mock.method(globalThis,'fetch',async()=>Response.json({reviews}));
  const rows=await loadReviews('');
  assert.deepEqual(rows,Array(5).fill({quote}));
  const html=tourDocument('__VARIANT__ /* REVIEWS */[]','A',rows);
  assert.ok(html.startsWith('A '));
  assert.ok(!html.includes('<'));
  assert.deepEqual(JSON.parse(html.slice(2)),rows);
});
