import React,{useMemo,useRef} from 'react';
import {PanResponder,View,StyleSheet} from 'react-native';
import {Image} from 'expo-image';
import Svg,{Line,Polygon} from 'react-native-svg';
import type {Point} from './cropEngine';
import type {CapturedPhoto} from './Crop';
import {moveCrease,splitCorners,type Guide} from './cropGeometry';
import {accent} from './preferences';

export {centered,splitCorners,fromPages,type Guide} from './cropGeometry';

const pad=24;
const actions=['increment','decrement','left','right','up','down'].map(name=>
  name==='increment'||name==='decrement'?{name}:{name,label:'Move '+name});
type Props={guide:Guide;top:boolean;original:CapturedPhoto;turns:number;box:{width:number;height:number};change:(next:Guide)=>void};
export default function Crease({guide,top,original,turns,box,change}:Props){
  const rotated=turns%2===1,ratio=rotated?original.height/original.width:original.width/original.height;
  const w=Math.max(1,Math.min(box.width-pad*2,(box.height-pad*2)*ratio)),h=w/ratio;
  const at=({x,y}:Point)=>({x:x*w+pad,y:y*h+pad});
  const [a,b]=guide.ends.map(at);
  const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const move=(start:Guide,i:number,dx:number,dy:number)=>change(moveCrease(start,top,i,dx,dy,w,h));
  const live=useRef({move,guide});
  live.current={move,guide};
  // Give each endpoint its own touch target. Capture the original geometry
  // once so the finger can cross the middle without switching drag modes.
  const handles=useMemo(()=>[0,1,2].map(i=>{
    let start:Guide;
    return PanResponder.create({
      onStartShouldSetPanResponder:()=>true,
      onPanResponderGrant:()=>{start=live.current.guide;},
      onPanResponderMove:(_,g)=>live.current.move(start,i,g.dx,g.dy),
      onPanResponderTerminationRequest:()=>false
    }).panHandlers;
  }),[]);
  const names=top?['Left endpoint','Right endpoint']:['Top endpoint','Bottom endpoint'];
  return <View style={{width:w+pad*2,height:h+pad*2,alignItems:'center',justifyContent:'center',...({touchAction:'none'} as object)}}>
    <Image source={original} cachePolicy="none" pointerEvents="none" contentFit="contain"
      style={{width:rotated?h:w,height:rotated?w:h,transform:[{rotate:turns*90+'deg'}]}}/>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        {splitCorners(guide,top).map((page,i)=><Polygon key={i} points={page.map(at).map(p=>p.x+','+p.y).join(' ')}
          stroke="#fff9ed" strokeWidth={1.5} fill={i?'#fbda820b':'#ffffff05'}/>)}
        {['#3c271c','#ffdc80'].map((stroke,i)=><Line key={stroke} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
          stroke={stroke} strokeWidth={i?2.5:5}/>)}
      </Svg>
    </View>
    <View style={StyleSheet.absoluteFill} accessible={false} {...handles[2]}/>
    {[a,b,mid].map(({x,y},i)=><View key={i} accessible pointerEvents="box-only" {...handles[i]}
      accessibilityLabel={names[i]??'Move crease'} accessibilityRole="adjustable"
      accessibilityValue={{text:Math.round((x-pad)/w*100)+'% across, '+Math.round((y-pad)/h*100)+'% down'}}
      accessibilityActions={actions}
      onAccessibilityAction={e=>{
        const d=e.nativeEvent.actionName;
        const step=d==='increment'?2:d==='decrement'?-2:0;
        move(guide,i,d==='left'?-2:d==='right'?2:top?0:step,d==='up'?-2:d==='down'?2:top?step:0);
      }}
      style={{position:'absolute',top:y-pad,left:x-pad,width:pad*2,height:pad*2,zIndex:i===2?1:2,alignItems:'center',justifyContent:'center'}}>
      <View style={{width:i===2?18:26,height:i===2?18:26,borderRadius:14,backgroundColor:i===2?'#ffdc80':accent(),borderWidth:3,borderColor:'white',elevation:3}}/>
    </View>)}
  </View>;
}
