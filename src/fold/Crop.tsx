import {accent,filled} from './preferences';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, ImageSourcePropType, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {Image,type ImageSource} from 'expo-image';
import Svg,{Line,Path,Polygon} from 'react-native-svg';
import {Ionicons} from '@expo/vector-icons';
import {detect,rectify,valid,type DetectionInfo,type FoldHint} from './cropEngine';
import {contains,insideHint,orient,resize,translate,sharedFold,nearestEdge,rotateOutline,validOutline} from './cropGeometry';
import {fromPages,splitCorners,type Guide} from './Crease';
import {pixels,encode} from './cropPixels';
import {colors,fonts} from './shared';

type Point={x:number;y:number};
export type CapturedPhoto={uri:string;width:number;height:number};
export type CropEdit={points:Point[];outline?:Point[];photo:CapturedPhoto};
type Props={
  artwork?:boolean;
  original:ImageSourcePropType;
  label:string;
  turns:number;
  previous?:CropEdit;
  spreadFrame?:Point[];
  applyFrame?:(frame:Point[])=>void;
  review?:{rotate:()=>void;undoDelete?:()=>void};
  cancel:()=>void;
  apply:(edit?:CropEdit)=>void;
};
const full=[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}];
const corners=['Top left','Top right','Bottom right','Bottom left'];
const interpolate=(p:Point,q:Point,t:number)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});

// Use source coordinates for edits. This keeps the original unmodified and
// lets the user change a face's rotation between visits to the crop editor.
function turn(points:Point[],count:number) {
  let result=points;
  for(let n=0;n<count%4;n++) {
    result=result.map(({x,y})=>({x:1-y,y:x}));
    result.unshift(result.pop()!);
  }
  return result;
}

async function findEdges(original:ImageSourcePropType,turns:number,hint?:FoldHint) {
  const {data,width,height}=await pixels(original,450);
  const view=orient(data,width,height,turns);
  const info:DetectionInfo={};
  const edges=detect(view.data,view.width,view.height,hint,info);
  return {ratio:view.width/view.height,edges:edges&&valid(edges)?edges:null,crease:!!info.crease};
}

async function cropPhoto(original:ImageSourcePropType,turns:number,points:Point[],outline?:Point[]):Promise<CropEdit> {
  const source=await pixels(original,2600);
  const raw=turn(points,4-turns);
  const shape=outline&&rotateOutline(outline,4-turns);
  const photo=await encode(rectify(source.data,source.width,source.height,raw,2200,shape));
  return {points:raw,photo,...(shape?{outline:shape}:{})};
}

// Only a confident crease can select a page without manual review. A detected
// outer rectangle alone may include the facing page as well.
export async function detectInside(original:ImageSourcePropType,turns:number,hint:FoldHint) {
  const {edges,crease}=await findEdges(original,turns,hint);
  if(crease&&edges)return cropPhoto(original,turns,edges);
}

export async function detectPair(original:CapturedPhoto,turns:number,top:boolean):Promise<Guide|undefined> {
  const small=await pixels(original,450);
  const view=orient(small.data,small.width,small.height,turns);
  const page=(side:FoldHint)=>{
    const info:DetectionInfo={};
    const corners=detect(view.data,view.width,view.height,side,info);
    return info.crease&&corners&&valid(corners)?corners:undefined;
  };
  const first=page(top?'top':'left'),second=page(top?'bottom':'right');
  if(!first||!second)return;
  const pair=sharedFold(first,second,top);
  if(!pair||!pair.every(valid))return;
  return fromPages(pair,top);
}

export async function cropPair(original:CapturedPhoto,turns:number,top:boolean,guide:Guide):Promise<[CropEdit,CropEdit]>{
  const pair=splitCorners(guide,top);
  if(!pair.every(valid))throw Error('Check the crease');
  const source=await pixels(original,2600);
  const make=async(edges:Point[])=>{
    const points=turn(edges,4-turns);
    const photo=await encode(rectify(source.data,source.width,source.height,points,2200));
    return {points,photo};
  };
  return [await make(pair[0]),await make(pair[1])];
}

function Grip({index,point,move,begin,selected,insert}:{insert?:()=>void;selected?:boolean;index:number;point:Point;move:(x:number,y:number)=>void;begin:()=>void}) {
  const start=useRef(point);
  const position=useRef(point);
  position.current=point;
  const [active,drag]=useState(false);
  const latest=useRef(move);
  latest.current=move;
  const startDrag=useRef(begin);
  startDrag.current=begin;
  const responder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{startDrag.current();start.current=position.current;drag(true);},
    onPanResponderMove:(_,g)=>latest.current(start.current.x+g.dx,start.current.y+g.dy),
    onPanResponderRelease:()=>drag(false),
    onPanResponderTerminationRequest:()=>false,
    onPanResponderTerminate:()=>drag(false),
  }),[]);
  return <View {...responder.panHandlers}
    accessible accessibilityLabel={selected===undefined?corners[index]+' corner':'Outline point '+(index+1)} accessibilityState={{selected}} accessibilityRole="adjustable"
    accessibilityActions={[
      ...['left','right','up','down'].map(name=>({name,label:'Move '+name})),
      ...(insert?[{name:'insert',label:'Add point after this one'}]:[]),
    ]}
    onAccessibilityAction={e=>{
      const dir=e.nativeEvent.actionName;
      if(dir==='insert'){insert?.();return;}
      begin();
      move(point.x+(dir==='left'?-2:dir==='right'?2:0),point.y+(dir==='up'?-2:dir==='down'?2:0));
    }}
    style={[s.hit,{top:point.y-24,left:point.x-24}]}>
    <View style={[s.grip,selected&&{backgroundColor:'#346659',borderColor:'#fff1ba'},active&&{transform:[{scale:1.3}]}]}><View style={s.dot}/></View>
  </View>;
}

export default function Crop({original,label,turns,previous,spreadFrame,applyFrame,cancel,apply,review,artwork=false}:Props) {
  const viewport=useWindowDimensions();
  const compact=viewport.height<500;
  const inline=compact&&viewport.width>=520;
  const [space,measure]=useState({width:0,height:0});
  const [ratio,setRatio]=useState(0);
  const [points,set]=useState(spreadFrame??turn(previous?.points??full,turns));
  const [tracing,setTracing]=useState(artwork&&!!previous?.outline);
  const [outline,setOutline]=useState(()=>rotateOutline(previous?.outline??[],turns));
  const [selected,select]=useState<number|null>(null);
  const [history,remember]=useState<Point[][]>([]);
  const selection=tracing?outline:points;
  const hint=insideHint(label);
  // Detect once. A quarter turn should rotate the user's adjusted selection too.
  const initialTurns=useRef(turns).current;
  const reviewing=!!review;
  function rotate(){
    if(!review||loading||locked.current||!ratio)return;
    set(points=>turn(points,1));
    setOutline(p=>rotateOutline(p,1));
    remember(stack=>stack.map(p=>rotateOutline(p,1)));
    suggest(edges=>edges&&turn(edges,1));
    setRatio(value=>1/value);
    review.rotate();
  }
  const [crease,setCrease]=useState(false);
  const [fixed,setFixed]=useState(false);
  const [auto,suggest]=useState<Point[]|null>(null);
  const [loading,load]=useState(true);
  const [saving,save]=useState(false);
  const [error,warn]=useState('');
  const alive=useRef(true);
  const locked=useRef(false);
  useEffect(()=>{
    alive.current=true;
    let active=true;
    const run=async()=>{
      try {
        const {ratio,edges,crease}=await findEdges(original,initialTurns,hint);
        if(!active)return;
        setRatio(ratio);
        if(edges) {
          setCrease(crease);
          suggest(edges);
          if(!previous&&!spreadFrame)set(edges);
        }
      } catch {
        if(!active)return;
        if(reviewing&&typeof original==='object'&&!Array.isArray(original)&&original.width&&original.height){
          setRatio(initialTurns%2?original.height/original.width:original.width/original.height);
          warn('Could not find the edges. Adjust the corners or use the full photo.');
        }else warn('Could not read this photo. Try a different one.');
      } finally {
        if(active)load(false);
      }
    };
    const timer=setTimeout(run,40);
    return ()=>{clearTimeout(timer);active=false;alive.current=false;};
  },[original,initialTurns,previous,spreadFrame,hint,reviewing]);

  const width=Math.max(0,Math.min(space.width-52,(space.height-52)*ratio));
  const height=ratio?width/ratio:0;
  const overlay=selection.map(({x,y})=>({x:x*width,y:y*height}));
  const coords=overlay.map(({x,y})=>x+','+y).join(' ');
  const dragStart=useRef(selection);
  const current=useRef(selection);
  current.current=selection;
  const begin=()=>{dragStart.current=current.current;};
  function changeOutline(next:Point[],index:number|null,before=outline) {
    if(locked.current)return;
    if(!validOutline(next)){warn('Keep the outline from crossing itself.');return;}
    warn('');
    remember(stack=>stack.at(-1)===before?stack:[...stack.slice(-29),before]);
    setOutline(next);
    select(index);
  }
  function addPoint(x:number,y:number) {
    if(!width||!height||locked.current)return;
    const edge=nearestEdge(overlay,{x,y});
    const next=outline.slice();
    next.splice(edge+1,0,{x:x/width,y:y/height});
    changeOutline(next,edge+1);
  }
  function undo(){
    if(!history.length)return;
    setOutline(history[history.length-1]);
    remember(history.slice(0,-1));
    select(null);
    warn('');
  }
  function chooseMode(mode:number){
    if(mode===2&&!outline.length)setOutline(points);
    setTracing(mode===2);
    setFixed(mode===1);
    select(null);
    warn('');
  }
  function changeFrame(next:Point[]){
    set(next);
    setOutline([]);
    remember([]);
    warn('');
  }
  function move(i:number,x:number,y:number) {
    if(locked.current)return;
    const next=resize(dragStart.current,i,x,y,width,height,fixed);
    if(tracing)changeOutline(next,i,dragStart.current);
    else if(valid(next))changeFrame(next);
  }
  const pan=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:e=>!locked.current&&contains(current.current,
      e.nativeEvent.locationX/width,e.nativeEvent.locationY/height),
    onPanResponderGrant:begin,
    onPanResponderMove:(_,g)=>{
      if(!locked.current)changeFrame(translate(dragStart.current,g.dx/width,g.dy/height));
    },
  }).panHandlers,[width,height]);
  const matching=auto&&points.every((p,i)=>Math.hypot((p.x-auto[i].x)*width,(p.y-auto[i].y)*height)<2);
  const showFold=crease&&matching&&hint;
  const seam=hint==='left'?1:hint==='top'?2:hint==='right'?3:0;
  async function commit() {
    if(locked.current||!ratio||loading)return;
    if(applyFrame){applyFrame(points);return;}
    if(tracing&&!validOutline(outline)){warn('Adjust the outline before saving.');return;}
    if(!tracing&&points.every((p,i)=>p.x===full[i].x&&p.y===full[i].y)){apply();return;}
    locked.current=true;
    save(true);
    warn('');
    try {
      await new Promise(resolve=>setTimeout(resolve,60));
      if(!alive.current)return;
      const edit=await cropPhoto(original,turns,points,tracing?outline:undefined);
      if(alive.current)apply(edit);
    } catch {
      if(alive.current)warn('Could not straighten this photo. Adjust the corners and try again.');
    } finally {
      locked.current=false;
      if(alive.current)save(false);
    }
  }

  const mode=tracing?2:fixed?1:0;
  const modes=artwork?['Free corners','Locked ratio','Outline']:['Free corners','Locked ratio'];
  const selector=(
    <View style={[s.switcher,compact&&{marginBottom:2},inline&&{flex:1,marginHorizontal:0}]}>
      {modes.map((name,i)=><Pressable key={name}
        accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{checked:mode===i}}
        disabled={loading||saving} onPress={()=>chooseMode(i)} style={[s.option,mode===i&&filled()]}>
        {(!artwork||viewport.width>=390)&&<Ionicons name={i===2?'git-network-outline':i?'lock-closed-outline':'move-outline'} size={16} color={mode===i?'white':colors.ink}/>}
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.mode,mode===i&&{color:'white'}]}>{name}</Text>
      </Pressable>)}
    </View>
  );
  return <View style={s.editor}>
    <View style={s.row}>
      <Pressable accessibilityRole="button" onPress={cancel} style={s.button}><Text style={s.label}>{review?'Retake':'Cancel'}</Text></Pressable>
      <Text style={s.heading} numberOfLines={1} adjustsFontSizeToFit>{review?'Check your photo':label}</Text>
      <Pressable disabled={loading||saving||!ratio} accessibilityRole="button" accessibilityLabel={review?'Use photo':'Apply crop'}
        onPress={commit} style={[s.button,filled(),(loading||saving||!ratio)&&{opacity:.55}]}>
        <Text style={[s.label,{color:'white'}]}>{review?'Use photo':'Apply'}</Text>
      </Pressable>
    </View>
    {!compact&&<Text style={s.title}>Crop &amp; straighten</Text>}
    {review?.undoDelete&&<Pressable accessibilityRole="button" onPress={review.undoDelete} style={s.button}>
      <Ionicons name="arrow-undo-outline" size={18} color={accent()}/><Text style={s.label}>Undo delete</Text>
    </Pressable>}
    {!inline&&selector}
    <View style={s.stage} onLayout={e=>measure(e.nativeEvent.layout)}>
      {!!width&&<View style={{width,height}}>
        <View pointerEvents="none" style={s.frame}>
          <Image source={original as ImageSource} cachePolicy="none" contentFit="fill" style={{
            width:turns%2?height:width,height:turns%2?width:height,transform:[{rotate:turns*90+'deg'}],
          }}/>
        </View>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={width} height={height}>
            <Path fill="#1e130f" fillOpacity={.61} fillRule="evenodd" d={'M0 0H'+width+'V'+height+'H0Z M'+coords+'Z'}/>
            {!tracing&&[1/3,2/3].flatMap(t=>[0,1].map(i=>{
              const a=interpolate(overlay[i],overlay[i+1],t);
              const b=interpolate(overlay[(i+3)%4],overlay[i+2],t);
              return <Line key={t+'-'+i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="white" opacity={.55}/>;
            }))}
            <Polygon points={coords} fill="none" stroke="#fff1ba" strokeWidth={2}/>
            {!tracing&&!!showFold&&<Line x1={overlay[seam].x} y1={overlay[seam].y}
              x2={overlay[(seam+1)%4].x} y2={overlay[(seam+1)%4].y}
              stroke="#9d4248" strokeWidth={3} strokeDasharray="7 5"/>}
          </Svg>
        </View>
        {tracing?<Pressable accessible={false} style={StyleSheet.absoluteFill}
          onPress={e=>addPoint(e.nativeEvent.locationX,e.nativeEvent.locationY)}/>:
          <View {...pan} style={[StyleSheet.absoluteFill,s.drag]}/>}
        {overlay.map((p,i)=><Grip key={i} index={i} point={p} selected={tracing?selected===i:undefined}
          insert={tracing?()=>{
            const midpoint=interpolate(p,overlay[(i+1)%overlay.length],.5);
            addPoint(midpoint.x,midpoint.y);
          }:undefined}
          begin={()=>{begin();if(tracing)select(i);}} move={(x,y)=>move(i,x,y)}/>)}
      </View>}
      {(loading||saving)&&<View style={s.wait}>
        <ActivityIndicator size="large" color="#fff1ba"/>
        <Text style={[s.label,{color:'white'}]}>{loading?'Finding edges…':'Straightening…'}</Text>
      </View>}
    </View>
    <Text numberOfLines={compact?1:2} adjustsFontSizeToFit style={[s.note,compact&&{height:24,paddingTop:3}]} accessibilityLiveRegion="polite">
      {error||(loading?' ':tracing?
        'Tap an edge to add a point. Drag points to trace the artwork. The area outside will be white.':
        showFold?'Fold found · '+label+' selected.':fixed?
        'Drag a corner to resize, or drag inside to move.':
        hint&&!crease?'Check the fold. Drag the corners to fit the '+hint+' page.':
        review&&auto?'Adjust the corners, then tap “Use photo” to straighten the artwork.':
        auto||previous||spreadFrame?'Drag the corners or move the selection.':'No clear edges found. Drag the corners by hand.')}
    </Text>
    <View style={[s.row,{justifyContent:'center',gap:inline||review?2:12}]}>
      {inline&&selector}
      {review&&<Pressable disabled={loading||saving||!ratio} accessibilityRole="button" accessibilityLabel="Rotate 90°"
        onPress={rotate} style={[s.button,s.reviewTool]}>
        <Ionicons name="refresh-outline" size={18} color={accent()}/><Text style={s.label}>Rotate</Text>
      </Pressable>}
      {tracing?[
        {name:'Undo',disabled:!history.length,press:undo},
        {name:'Remove point',disabled:selected===null||outline.length<=3,
          press:()=>changeOutline(outline.filter((_,i)=>i!==selected),null)},
      ].map(({name,disabled,press})=><Pressable key={name} accessibilityRole="button" accessibilityLabel={name}
        disabled={disabled||saving} onPress={press} style={[s.button,s.reviewTool,disabled&&{opacity:.4}]}>
        <Text style={s.label}>{name}</Text>
      </Pressable>):<>
      <Pressable disabled={!auto||saving} accessibilityRole="button" onPress={()=>{if(auto)changeFrame(auto);}}
        style={[s.button,review&&s.reviewTool,!auto&&{opacity:.4}]}>
        <Ionicons name="scan-outline" size={18} color={accent()}/><Text style={s.label}>Auto</Text>
      </Pressable>
      <Pressable disabled={loading||saving} accessibilityRole="button" onPress={()=>changeFrame(full)} style={[s.button,review&&s.reviewTool]}>
        <Ionicons name="expand-outline" size={18} color={accent()}/><Text style={s.label}>Full photo</Text>
      </Pressable>
      </>}
    </View>
  </View>;
}

const s=StyleSheet.create({
  drag:{position:'absolute',...({touchAction:'none'} as object)},
  switcher:{flexDirection:'row',marginHorizontal:12,borderRadius:24,backgroundColor:'#F3E6DA',marginBottom:10},
  option:{flex:1,minHeight:44,borderRadius:24,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:5},
  mode:{fontFamily:fonts.sans,color:colors.ink,fontSize:14,flexShrink:1},
  editor:{flex:1,backgroundColor:colors.paper},
  row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingVertical:6,paddingHorizontal:9},
  heading:{fontFamily:fonts.serif,fontSize:23,color:colors.ink,textAlign:'center',flex:1},
  title:{fontFamily:fonts.serif,fontSize:30,color:colors.ink,textAlign:'center',marginBottom:12},
  button:{minHeight:44,justifyContent:'center',alignItems:'center',paddingHorizontal:14,borderRadius:24,flexDirection:'row',gap:7},
  reviewTool:{paddingHorizontal:7,gap:4},
  label:{fontFamily:fonts.sans,fontSize:15,color:colors.ink},
  note:{height:50,lineHeight:18,fontFamily:fonts.sans,fontSize:14,color:colors.ink,textAlign:'center',paddingHorizontal:12,paddingTop:12},
  stage:{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:'#30231f',overflow:'hidden'},
  frame:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center'},
  wait:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',backgroundColor:'#281812cc',gap:14},
  hit:{position:'absolute',height:48,width:48,alignItems:'center',justifyContent:'center',...({touchAction:'none'} as object)},
  grip:{width:24,height:24,borderRadius:12,borderWidth:3,borderColor:'white',backgroundColor:'#954f53',
    elevation:4,alignItems:'center',justifyContent:'center',shadowColor:'black',shadowOffset:{width:0,height:1},shadowOpacity:.5,shadowRadius:3},
  dot:{width:6,height:6,borderRadius:3,backgroundColor:'#ffe7bb'},
});
