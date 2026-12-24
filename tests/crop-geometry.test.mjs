import engine from '../src/fold/cropEngine.js';
// Run with Node 22.18+ using node --test tests/crop-geometry.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import {detectSpread, fitCrease, orient, resize, translate, nearestEdge, rotateOutline, validOutline} from '../src/fold/cropGeometry.ts';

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

test('a tilted sheet of artwork is detected and straightened with its edges intact',()=>{
  const width=360,height=300;
  const data=new Uint8ClampedArray(width*height*4);
  const corners=[[41,25],[326,49],[303,257],[64,276]];
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
   const paper=corners.every(([a,b],i)=>{
     const [c,d]=corners[(i+1)%4];
     return (x-a)*(d-b)<=(y-b)*(c-a);
   });
   const mark=Math.hypot(x-178,y-150)<45;
   data.set(paper?mark?[215,65,41,255]:[251,246,233,255]:[32,45,56,255],4*(y*width+x));
  }
  const edges=engine.detect(data,width,height);
  assert.ok(edges);
  edges.forEach(({x,y},i)=>{
    assert.ok(Math.abs(x*(width-1)-corners[i][0])<2);
    assert.ok(Math.abs(y*(height-1)-corners[i][1])<2);
  });
  const result=engine.rectify(data,width,height,edges);
  const pixel=(x,y)=>result.data.slice((y*result.width+x)*4,(y*result.width+x)*4+3);
  for(const x of [3,result.width-4])for(const y of [3,result.height-4]){
    assert.deepEqual([...pixel(x,y)],[251,246,233]);
  }
  assert.deepEqual([...pixel(result.width>>1,result.height>>1)],[215,65,41]);
  assert.equal(engine.detect(new Uint8ClampedArray(data.length),width,height),null);
});

const frame=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
const notched=[frame[0],{x:.25,y:0},{x:.25,y:.6},{x:.75,y:.6},{x:.75,y:0},...frame.slice(1)];
test('outline handles more than four corners, including the closing edge and inward cuts',()=>{
  assert.equal(nearestEdge(frame,{x:.03,y:.45}),3);
  assert.equal(nearestEdge(frame,{x:.7,y:.03}),0);
  assert(validOutline(notched));
  assert(validOutline([frame[0],{x:.3,y:0},...frame.slice(1)]));
  assert(!validOutline([frame[0],frame[2],frame[1],frame[3]]));
  assert(!validOutline([frame[0],frame[0],...frame.slice(1)]));
  assert(!validOutline([frame[0],frame[1],{x:.2,y:0},frame[2],frame[3]]));
  assert(!validOutline([...notched,{x:-.5,y:.6}]));
  for(let n=0;n<4;n++){
    const turned=rotateOutline(notched,n);
    assert(validOutline(turned));
    const restored=rotateOutline(turned,4-n);
    restored.forEach((v,i)=>{close(v.x,notched[i].x);close(v.y,notched[i].y)});
  }
});

test('outlined photo keeps both sides of a concave shape and fills only the cutout white',()=>{
  const data=new Uint8ClampedArray(101*101*4).fill(40);
  const out=engine.rectify(data,101,101,frame,2200,notched);
  const pixel=(x,y)=>out.data[4*(y*out.width+x)];
  assert.equal(pixel(10,20),40);
  assert.equal(pixel(90,20),40);
  assert.equal(pixel(50,20),255);
  assert.equal(pixel(50,80),40);
  assert.equal(pixel(100,100),40);
  assert.equal(data[4*(20*101+50)],40);
});

test('perspective correction uses the original anchors and includes points beyond the detected sheet',()=>{
  const data=Uint8ClampedArray.from({length:300*250*4},(_,i)=>i%199);
  const plain=engine.rectify(data,300,250,original);
  const midpoint={x:(original[0].x+original[1].x)/2,y:(original[0].y+original[1].y)/2};
  const outline=[original[0],midpoint,...original.slice(1)];
  assert.deepEqual(engine.rectify(data,300,250,original,2200,outline),plain);
  const expanded=engine.rectify(data,300,250,original,2200,[...original,{x:0,y:.4}]);
  assert(expanded.width>plain.width);
  const inset=frame.map(p=>({x:.25+.5*p.x,y:.25+.5*p.y}));
  const cropped=engine.rectify(data,300,250,frame,2200,inset);
  assert.equal(cropped.width,151);
  assert.equal(cropped.height,126);
});

test('whole-spread crops keep both crease endpoints on the selected edges',()=>{
  for(const top of [true,false]){
    const ends=top?[{x:0,y:.48},{x:1,y:.59}]:[{x:.41,y:0},{x:.62,y:1}];
    const guide=fitCrease(original,ends,top);
    assert.deepEqual(guide.frame,original);
    const pairs=top?[[0,3],[1,2]]:[[0,1],[3,2]];
    pairs.forEach(([a,b],i)=>{
      const p=guide.ends[i],u=original[a],v=original[b];
      close((p.x-u.x)*(v.y-u.y),(p.y-u.y)*(v.x-u.x));
      const axis=top?'y':'x';
      assert.ok(u[axis]<p[axis]&&p[axis]<v[axis]);
    });
    const reset=fitCrease(original,undefined,top);
    pairs.forEach(([a,b],i)=>{
      for(const axis of ['x','y'])close(reset.ends[i][axis],(original[a][axis]+original[b][axis])/2);
    });
    const reopened=fitCrease(original,guide.ends,top);
    reopened.ends.forEach((p,i)=>{close(p.x,guide.ends[i].x);close(p.y,guide.ends[i].y)});
  }
});

test('full spreads turn once only when the perpendicular crease is detected',()=>{
  const data=new Uint8ClampedArray(width*height*4);
  const photo={data,width,height};
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const inside=x>20&&x<width-20&&y>20&&y<height-20;
    const c=inside?238:35;
    data.set([c,c,c,255],4*(y*width+x));
  }
  assert.equal(detectSpread(photo,0,false),undefined);
  for(let y=21;y<height-20;y++)for(let x=209;x<=211;x++)data.set([85,85,85,255],4*(y*width+x));
  const rotated=orient(data,width,height,1);
  for(const top of [false,true]){
    const upright=top?rotated:photo, sideways=top?photo:rotated;
    assert.equal(detectSpread(upright,0,top)?.turns,0);
    assert.equal(detectSpread(sideways,0,top)?.turns,1);
    assert.equal(detectSpread(sideways,0,top,false),undefined);
  }
});

import {centered,fromPages,moveCrease,sourcePages,splitCorners} from '../src/fold/cropGeometry.ts';

test('both crease handles move independently in two axes and survive retry and outer crop',()=>{
  for(const top of [true,false]){
    const initial=centered(top);
    const a=moveCrease(initial,top,0,42,30,width,height);
    const b=moveCrease(a,top,1,-42,-30,width,height);
    assert.deepEqual(initial,centered(top));
    assert.deepEqual(a.ends[1],initial.ends[1]);
    assert.deepEqual(b.ends[0],a.ends[0]);
    assert.deepEqual(b.ends,top?[{x:.1,y:.6},{x:.9,y:.4}]:[{x:.6,y:.1},{x:.4,y:.9}]);
    assert.deepEqual(b.frame,initial.frame);
    const loaded=JSON.parse(JSON.stringify(b));
    assert.deepEqual(fromPages(splitCorners(loaded,top),top),b);
    const inset=frame.map(p=>({x:.03+.94*p.x,y:.03+.94*p.y}));
    assert.deepEqual(fitCrease(inset,b.ends,top,b.frame).ends,b.ends);
    const c=moveCrease(b,top,2,70,-20,width,height);
    for(const axis of ['x','y'])close(c.ends[0][axis]-b.ends[0][axis],c.ends[1][axis]-b.ends[1][axis]);
    assert.notDeepEqual(c.ends,b.ends);
    const beyond=moveCrease(c,top,0,-width,-height,width,height);
    assert.deepEqual(beyond.ends[1],c.ends[1]);
    assert.ok(splitCorners(beyond,top).every(engine.valid));
    const crossed=moveCrease(initial,top,0,top?width:0,top?0:height,width,height);
    assert.ok(splitCorners(crossed,top).every(engine.valid));
    assert.ok(crossed.ends[0][top?'x':'y']>.9);
    const near=moveCrease(initial,top,0,top?0:-.47*width,top?-.47*height:0,width,height);
    close(near.ends[0][top?'y':'x'],.03);
  }
});

test('both rectified pages land on the two exact tilted seam endpoints after each rotation',()=>{
  // The channels encode source coordinates. Sample all four exported corners
  // after rotating back to the preview so this checks actual pixels, not labels.
  const w=201,h=151,data=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)data.set([x,y,0,255],4*(y*w+x));
  for(const top of [false,true])for(const turns of [0,1,2,3]){
    const guide={frame:original,ends:top?[{x:.15,y:.56},{x:.77,y:.42}]:[{x:.38,y:.19},{x:.57,y:.71}]};
    const pages=sourcePages(guide,top,turns);
    const expected=splitCorners(guide,top);
    pages.forEach((quad,i)=>{
      const raw=engine.rectify(data,w,h,quad);
      const page=orient(raw.data,raw.width,raw.height,turns);
      frame.forEach((p,j)=>{
        const offset=4*(p.y*(page.height-1)*page.width+p.x*(page.width-1));
        const [source]=rotateOutline([expected[i][j]],4-turns);
        assert.ok(Math.abs(page.data[offset]-source.x*(w-1))<1.01);
        assert.ok(Math.abs(page.data[offset+1]-source.y*(h-1))<1.01);
      });
    });
  }
});
