import {accent,filled} from './preferences';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ActivityIndicator, ImageSourcePropType, PanResponder, Pressable, StyleSheet, Text, View, useWindowDimensions} from 'react-native';
import {Image,type ImageSource} from 'expo-image';
import Svg,{Line,Path,Polygon} from 'react-native-svg';
import {Ionicons} from '@expo/vector-icons';
import {detect,rectify,valid,type DetectionInfo,type FoldHint} from './cropEngine';
import {contains,insideHint,orient,resize,translate,sharedFold} from './cropGeometry';
import {fromPages,splitCorners,type Guide} from './Crease';
import {pixels,encode} from './cropPixels';
import {colors,fonts} from './shared';

type Point={x:number;y:number};
export type CapturedPhoto={uri:string;width:number;height:number};
export type CropEdit={points:Point[];photo:CapturedPhoto};
type Props={
  original:ImageSourcePropType;
  label:string;
  turns:number;
  previous?:CropEdit;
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

async function cropPhoto(original:ImageSourcePropType,turns:number,points:Point[]):Promise<CropEdit> {
  const source=await pixels(original,2600);
  const raw=turn(points,4-turns);
  const photo=await encode(rectify(source.data,source.width,source.height,raw,2200));
  return {points:raw,photo};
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

function Grip({index,point,move,begin}:{index:number;point:Point;move:(x:number,y:number)=>void;begin:()=>void}) {
  const start=useRef(point);
  const position=useRef(point);
  position.current=point;
  const [active,drag]=useState(false);
  const latest=useRef(move);
  latest.current=move;
  const responder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onMoveShouldSetPanResponder:()=>true,
    onPanResponderGrant:()=>{begin();start.current=position.current;drag(true);},
    onPanResponderMove:(_,g)=>latest.current(start.current.x+g.dx,start.current.y+g.dy),
    onPanResponderRelease:()=>drag(false),
    onPanResponderTerminationRequest:()=>false,
    onPanResponderTerminate:()=>drag(false),
  }),[]);
  return <View {...responder.panHandlers}
    accessible accessibilityLabel={corners[index]+' corner'} accessibilityRole="adjustable"
    accessibilityActions={['left','right','up','down'].map(name=>({name,label:'Move '+name}))}
    onAccessibilityAction={e=>{
      begin();
      const dir=e.nativeEvent.actionName;
      move(point.x+(dir==='left'?-2:dir==='right'?2:0),point.y+(dir==='up'?-2:dir==='down'?2:0));
    }}
    style={[s.hit,{top:point.y-24,left:point.x-24}]}>
    <View style={[s.grip,active&&{transform:[{scale:1.3}]}]}><View style={s.dot}/></View>
  </View>;
}

export default function Crop({original,label,turns,previous,cancel,apply}:Props) {
  const viewport=useWindowDimensions();
  const compact=viewport.height<500;
  const inline=compact&&viewport.width>=520;
  const [space,measure]=useState({width:0,height:0});
  const [ratio,setRatio]=useState(0);
  const [points,set]=useState(turn(previous?.points??full,turns));
  const hint=insideHint(label);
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
        const {ratio,edges,crease}=await findEdges(original,turns,hint);
        if(!active)return;
        setRatio(ratio);
        if(edges) {
          setCrease(crease);
          suggest(edges);
          if(!previous)set(edges);
        }
      } catch {
        if(active)warn('Could not read this photo. Try a different one.');
      } finally {
        if(active)load(false);
      }
    };
    const timer=setTimeout(run,40);
    return ()=>{clearTimeout(timer);active=false;alive.current=false;};
  },[original,turns,previous,hint]);

  const width=Math.max(0,Math.min(space.width-52,(space.height-52)*ratio));
  const height=ratio?width/ratio:0;
  const overlay=points.map(({x,y})=>({x:x*width,y:y*height}));
  const coords=overlay.map(({x,y})=>x+','+y).join(' ');
  const dragStart=useRef(points);
  const current=useRef(points);
  current.current=points;
  const begin=()=>{dragStart.current=current.current;};
  function move(i:number,x:number,y:number) {
    if(locked.current)return;
    const next=resize(dragStart.current,i,x,y,width,height,fixed);
    if(valid(next))set(next);
  }
  const pan=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:e=>!locked.current&&contains(current.current,
      e.nativeEvent.locationX/width,e.nativeEvent.locationY/height),
    onPanResponderGrant:begin,
    onPanResponderMove:(_,g)=>{
      if(!locked.current)set(translate(dragStart.current,g.dx/width,g.dy/height));
    },
  }).panHandlers,[width,height]);
  const matching=auto&&points.every((p,i)=>Math.hypot((p.x-auto[i].x)*width,(p.y-auto[i].y)*height)<2);
  const showFold=crease&&matching&&hint;
  const seam=hint==='left'?1:hint==='top'?2:hint==='right'?3:0;
  async function commit() {
    if(locked.current||!ratio||loading)return;
    if(points.every((p,i)=>p.x===full[i].x&&p.y===full[i].y)){apply();return;}
    locked.current=true;
    save(true);
    warn('');
    try {
      await new Promise(resolve=>setTimeout(resolve,60));
      if(!alive.current)return;
      const edit=await cropPhoto(original,turns,points);
      if(alive.current)apply(edit);
    } catch {
      if(alive.current)warn('Could not straighten this photo. Adjust the corners and try again.');
    } finally {
      locked.current=false;
      if(alive.current)save(false);
    }
  }

  const selector=(
    <View style={[s.switcher,compact&&{marginBottom:2},inline&&{flex:1,marginHorizontal:0}]}>
      {['Free corners','Locked ratio'].map((name,i)=><Pressable key={name}
        accessibilityRole="radio" accessibilityLabel={name} accessibilityState={{checked:fixed===!!i}}
        onPress={()=>setFixed(!!i)} style={[s.option,fixed===!!i&&filled()]}>
        <Ionicons name={i?'lock-closed-outline':'move-outline'} size={16} color={fixed===!!i?'white':colors.ink}/>
        <Text style={[s.mode,fixed===!!i&&{color:'white'}]}>{name}</Text>
      </Pressable>)}
    </View>
  );
  return <View style={s.editor}>
    <View style={s.row}>
      <Pressable accessibilityRole="button" onPress={cancel} style={s.button}><Text style={s.label}>Cancel</Text></Pressable>
      <Text style={s.heading} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
      <Pressable disabled={loading||saving||!ratio} accessibilityRole="button" accessibilityLabel="Apply crop"
        onPress={commit} style={[s.button,filled(),(loading||saving||!ratio)&&{opacity:.55}]}>
        <Text style={[s.label,{color:'white'}]}>Apply</Text>
      </Pressable>
    </View>
    {!compact&&<Text style={s.title}>Crop &amp; straighten</Text>}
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
            {[1/3,2/3].flatMap(t=>[0,1].map(i=>{
              const a=interpolate(overlay[i],overlay[i+1],t);
              const b=interpolate(overlay[(i+3)%4],overlay[i+2],t);
              return <Line key={t+'-'+i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="white" opacity={.55}/>;
            }))}
            <Polygon points={coords} fill="none" stroke="#fff1ba" strokeWidth={2}/>
            {!!showFold&&<Line x1={overlay[seam].x} y1={overlay[seam].y}
              x2={overlay[(seam+1)%4].x} y2={overlay[(seam+1)%4].y}
              stroke="#9d4248" strokeWidth={3} strokeDasharray="7 5"/>}
          </Svg>
        </View>
        <View {...pan} style={[StyleSheet.absoluteFill,s.drag]}/>
        {overlay.map((p,i)=><Grip key={i} index={i} point={p} begin={begin} move={(x,y)=>move(i,x,y)}/>)}
      </View>}
      {(loading||saving)&&<View style={s.wait}>
        <ActivityIndicator size="large" color="#fff1ba"/>
        <Text style={[s.label,{color:'white'}]}>{loading?'Finding edges…':'Straightening…'}</Text>
      </View>}
    </View>
    <Text numberOfLines={compact?1:2} adjustsFontSizeToFit style={[s.note,compact&&{height:24,paddingTop:3}]} accessibilityLiveRegion="polite">
      {error||(loading?' ':showFold?'Fold found · '+label+' selected.':fixed?
        'Drag a corner to resize, or drag inside to move.':
        hint&&!crease?'Check the fold. Drag the corners to fit the '+hint+' page.':
        auto||previous?'Drag the corners or move the selection.':'No clear edges found. Drag the corners by hand.')}
    </Text>
    <View style={[s.row,{justifyContent:'center',gap:inline?2:12}]}>
      {inline&&selector}
      <Pressable disabled={!auto||saving} accessibilityRole="button" onPress={()=>{if(auto)set(auto);}}
        style={[s.button,!auto&&{opacity:.4}]}>
        <Ionicons name="scan-outline" size={18} color={accent()}/><Text style={s.label}>Auto</Text>
      </Pressable>
      <Pressable disabled={loading||saving} accessibilityRole="button" onPress={()=>set(full)} style={s.button}>
        <Ionicons name="expand-outline" size={18} color={accent()}/><Text style={s.label}>Full photo</Text>
      </Pressable>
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
