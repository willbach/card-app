import test from 'node:test';
import assert from 'node:assert/strict';
import {acceptFaces,canChooseFold,hasInsideSpread,insideActions,savedFaces} from '../src/fold/scanFaces.ts';

const face=label=>({label,original:{uri:label},extra:label.startsWith('Insert'),turns:0});
const asCard=(format,faces)=>({format,images:faces.map(f=>f.original),faceLabels:faces.map(f=>f.label)});
for(const [format,first,second] of [['folded','Inside left','Inside right'],['top','Inside top','Inside bottom']]){
  test(format+' front-only and partial edits offer only missing pages and never pair the back',()=>{
    for(const tail of [[],[face('Back')]]){
      const initial=[face('Front'),...tail];
      const options=insideActions(format,initial);
      assert.deepEqual(options.map(x=>[x.slot,x.both]),[[1,true],[1,false],[2,false]]);
      for(const [a,b] of [[first,second],[second,first]]){
        const one=acceptFaces(initial,1,true,[face(a)]);
        assert.equal(hasInsideSpread(asCard(format,one)),false);
        const actions=insideActions(format,one);
        assert.equal(actions.length,1);
        assert.equal(actions[0].title,'Add '+b.toLowerCase());
        const full=acceptFaces(one,actions[0].index,true,[face(b)]);
        assert.deepEqual(full,[initial[0],face(first),face(second),...tail]);
        assert.equal(hasInsideSpread(asCard(format,full)),true);
        assert.deepEqual(insideActions(format,full),[]);
      }
    }
  });
  test(format+' simultaneous spread inserts before extras without modifying the original',()=>{
    const initial=[face('Front'),face('Insert 1'),face('Back')];
    const action=insideActions(format,initial).find(x=>x.both);
    const full=acceptFaces(initial,action.index,true,[face(first),face(second)]);
    assert.deepEqual(full,[initial[0],face(first),face(second),initial[1],initial[2]]);
    assert.deepEqual(initial.map(f=>f.label),['Front','Insert 1','Back']);
    const replaced=acceptFaces(full,1,false,[{...face(first),turns:1}]);
    assert.equal(replaced[1].turns,1);
    assert.deepEqual(replaced.slice(2),full.slice(2));
  });
  test(format+' legacy two-photo record preserves the back',()=>{
    const faces=savedFaces({format,images:[1,2]});
    assert.deepEqual(faces.map(f=>f.label),['Front','Back']);
    assert.equal(insideActions(format,faces).length,3);
  });
}
test('only simple flat cards can opt into a new fold',()=>{
  for(const format of ['postcard','invitation','photo']){
    for(const images of [[1],[1,2]]){
      const faces=savedFaces({format,images});
      assert.equal(canChooseFold(format,faces),true);
      assert.deepEqual(insideActions(format,faces),[]);
    }
    assert.equal(canChooseFold(format,[face('Front'),face('Insert 1')]),false);
  }
  for(const format of ['artwork','folded','top'])assert.equal(canChooseFold(format,savedFaces({format,images:[1]})),false);
});
