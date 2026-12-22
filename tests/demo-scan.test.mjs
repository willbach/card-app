import {test} from 'node:test';
import assert from 'node:assert/strict';
import {activateWithDemoScan,holdDemoScan,readDemoScan,subscribeDemoScan,takeDemoScan} from '../src/fold/demoScan.ts';

test('a guest scan is private until sign-in, survives failure, and transfers once to the intended session',async()=>{
  const changes=[];
  const unsubscribe=subscribeDemoScan(()=>changes.push(readDemoScan()));
  const scan={schema:1,completed:[{id:'one',format:'artwork'}],albums:[]};
  holdDemoScan(scan);
  assert.equal(takeDemoScan('test'),undefined);
  await assert.rejects(activateWithDemoScan('failed',async()=>{throw Error('cancelled');}));
  assert.equal(takeDemoScan('failed'),undefined);
  assert.equal(readDemoScan(),scan);
  await activateWithDemoScan('test',async()=>{});
  assert.equal(takeDemoScan('different'),undefined);
  assert.equal(takeDemoScan('test'),scan);
  assert.equal(takeDemoScan('test'),undefined);
  assert.deepEqual(changes,[scan,undefined]);
  unsubscribe();
});

test('discarded photos are not sent on a later sign-in',async()=>{
  holdDemoScan({schema:1,state:{stage:'review'},completed:[],albums:[]});
  holdDemoScan();
  await activateWithDemoScan('later',async()=>{});
  assert.equal(takeDemoScan('later'),undefined);
});

test('a draft stays available when the account page unmounts during activation',async()=>{
  const draft={schema:1,state:{stage:'review'},completed:[],albums:[]};
  holdDemoScan(draft);
  await activateWithDemoScan('session',async()=>holdDemoScan());
  assert.equal(takeDemoScan('session'),draft);
});
