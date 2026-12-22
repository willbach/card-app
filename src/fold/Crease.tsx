import React,{useMemo,useRef} from 'react';
import {PanResponder,View,StyleSheet} from 'react-native';
import {Image} from 'expo-image';
import Svg,{Line,Polygon} from 'react-native-svg';
import {valid,type Point} from './cropEngine';
import type {CapturedPhoto} from './Crop';
import {fitCrease,translate} from './cropGeometry';
import {accent} from './preferences';

// Coordinates are normalized to the upright preview. Share both endpoints so
// the two rectified images can neither overlap nor leave a gap at the crease.
export type Guide={frame:Point[];ends:Point[]};
export function centered(top:boolean):Guide{
  return {frame:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}],
    ends:top?[{x:0,y:.5},{x:1,y:.5}]:[{x:.5,y:0},{x:.5,y:1}]};
}
export function splitCorners({frame:[a,b,c,d],ends:[p,q]}:Guide,top:boolean){
  return top?[[a,b,q,p],[p,q,c,d]]:[[a,p,q,d],[p,b,c,q]];
}
export function fromPages([a,b]:Point[][],top:boolean):Guide{
  return top?{frame:[a[0],a[1],b[2],b[3]],ends:[a[3],a[2]]}
    :{frame:[a[0],b[1],b[2],a[3]],ends:[a[1],a[2]]};
}

type Props={guide:Guide;top:boolean;original:CapturedPhoto;turns:number;box:{width:number;height:number};change:(next:Guide)=>void};
export default function Crease({guide,top,original,turns,box,change}:Props){
  const rotated=turns%2===1,ratio=rotated?original.height/original.width:original.width/original.height;
  const w=Math.max(1,Math.min(box.width-44,(box.height-44)*ratio)),h=w/ratio;
  const at=({x,y}:Point)=>({x:x*w+22,y:y*h+22});
  const [a,b]=guide.ends.map(at);
  const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  const move=(start:Guide,i:number,dx:number,dy:number)=>{
    const clamp=(n:number)=>Math.min(1,Math.max(0,n));
    const ends=i===2?translate(start.ends,dx/w,dy/h):start.ends.map((p,j)=>i===j?{x:clamp(p.x+dx/w),y:clamp(p.y+dy/h)}:p);
    const next=fitCrease(start.frame,ends,top);
    if(splitCorners(next,top).every(valid))change(next);
  };
  const drag=useRef({start:guide,i:0});
  const live=useRef({move,guide,a,b});
  live.current={move,guide,a,b};
  const responder=useMemo(()=>PanResponder.create({
    onStartShouldSetPanResponder:()=>true,
    onPanResponderGrant:e=>{
      const {locationX:x,locationY:y}=e.nativeEvent;
      const dist=(pt:Point)=>Math.hypot(pt.x-x,pt.y-y);
      const {guide:start,a,b}=live.current;
      const radius=Math.min(24,Math.hypot(a.x-b.x,a.y-b.y)*.3);
      drag.current={start,i:dist(a)<radius?0:dist(b)<radius?1:2};
    },
    onPanResponderMove:(_,g)=>live.current.move(drag.current.start,drag.current.i,g.dx,g.dy),
    onPanResponderTerminationRequest:()=>false
  }),[]);
  const names=top?['Left endpoint','Right endpoint']:['Top endpoint','Bottom endpoint'];
  return <View style={{width:w+44,height:h+44,alignItems:'center',justifyContent:'center',...({touchAction:'none'} as object)}} {...responder.panHandlers}>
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
    {[a,b,mid].map(({x,y},i)=><View key={i} accessible pointerEvents="none"
      accessibilityLabel={names[i]??'Move crease'} accessibilityRole="adjustable"
      accessibilityActions={['left','right','up','down'].map(name=>({name,label:'Move '+name}))}
      onAccessibilityAction={e=>{const d=e.nativeEvent.actionName;move(guide,i,d==='left'?-2:d==='right'?2:0,d==='up'?-2:d==='down'?2:0);}}
      style={{position:'absolute',top:y-21,left:x-21,width:42,height:42,alignItems:'center',justifyContent:'center'}}>
      <View style={{width:i===2?16:22,height:i===2?16:22,borderRadius:14,backgroundColor:i===2?'#ffdc80':accent(),borderWidth:3,borderColor:'white',elevation:3}}/>
    </View>)}
  </View>;
}
