import {build} from 'esbuild';
import assert from 'node:assert/strict';

// Exercise the real paywall bridge with a deterministic substitute for Apple.
const compiled=await build({entryPoints:['../src/fold/paywall.ts'],bundle:true,format:'esm',platform:'node',write:false,
  define:{'process.env.EXPO_PUBLIC_SANDBOX_PURCHASES':'"1"'},
  plugins:[{name:'native',setup(b){
    b.onResolve({filter:/^(react-native|\.\/promotions|\.\.\/lib\/tourTracking)$/},args=>({path:args.path,namespace:'test'}));
    b.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`
      export const Linking={},compareTours=true,store=globalThis.mockStore;
      export const promotion=async code=>({'123456':'free','012345':'annual_promo'})[code]||'invalid';
    `}));
  }}]});
const calls=[];
let result='active',restored='';
globalThis.mockStore={
  price:async discount=>discount?'$4.99':'$19.99',
  buy:async(discount,price)=>{calls.push([discount,price]);return result;},
  restore:async()=>restored,
};
const {paywall,sandboxTour}=await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].contents).toString('base64'));
assert.equal(sandboxTour,true);
const send=(action,code,price)=>paywall(JSON.stringify({id:42,action,code,price}));
assert.equal((await send('load')).price,'$19.99');
assert.equal((await send('buy',undefined,'$19.99')).done,true);
assert.equal((await send('apply','012345')).price,'$4.99');
assert.equal((await send('buy','012345','$4.99')).done,true);
assert.equal((await send('buy','123456')).done,true);
assert.ok((await send('buy','111111')).error);
assert.deepEqual(calls,[[false,'$19.99'],[true,'$4.99']]);
for(result of ['pending','cancelled','unavailable'])assert.ok(!(await send('buy',undefined,'$19.99')).done);
assert.ok((await send('restore')).error);
restored='annual';
assert.equal((await send('restore')).done,true);
console.log('Paywall bridge passed with simulated StoreKit responses.');
