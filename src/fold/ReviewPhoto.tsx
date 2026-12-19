import {photoRatio} from './CardPhoto';
import {accent} from './preferences';
import React,{useMemo,useRef,useState} from 'react';
import {ImageSourcePropType,PanResponder,Pressable,StyleSheet,Text,View} from 'react-native';
import {Image,type ImageSource} from 'expo-image';
import {Ionicons} from '@expo/vector-icons';
import {colors,fonts} from './shared';

type Props={photo:ImageSourcePropType; turns:number; title:string; close:()=>void; retake?:()=>void;remove?:()=>void};
const zero={x:0,y:0};
const limit=(v:number,range:number)=>Math.max(-range,Math.min(range,v));

export default function ReviewPhoto({photo,turns,title,close,retake,remove}:Props) {
  const [box,setBox]=useState({w:0,h:0});
  const [offset,setOffset]=useState<typeof zero|null>(null);
  const position=useRef(offset);
  position.current=offset;
  const raw=photoRatio(photo);
  const rotated=turns%2===1;
  const ratio=rotated?1/raw:raw;
  const w=Math.min(box.w,box.h*ratio),h=w/ratio;
  const k=2.5;
  const dx=Math.max(0,(k*w-box.w)/2),dy=Math.max(0,(k*h-box.h)/2);
  const toggle=()=>setOffset(old=>old?null:zero);
  const handlers=useMemo(()=>{
    let origin:typeof offset=null;
    return PanResponder.create({
      onStartShouldSetPanResponder:()=>true,
      onMoveShouldSetPanResponder:()=>true,
      onPanResponderGrant:()=>{origin=position.current;},
      onPanResponderMove:(_,g)=>{
        if(origin)setOffset({x:limit(origin.x+g.dx,dx),y:limit(origin.y+g.dy,dy)});
      },
      onPanResponderRelease:(e,g)=>{
        if(Math.hypot(g.dx,g.dy)>8)return;
        const {locationX,locationY}=e.nativeEvent;
        setOffset(origin?null:{x:limit((box.w/2-locationX)*k,dx),y:limit((box.h/2-locationY)*k,dy)});
      },
    }).panHandlers;
  },[box.w,box.h,dx,dy]);
  return <View style={s.wrap}>
    <View style={s.row}>
      <Pressable onPress={close} accessibilityRole="button" accessibilityLabel="Close preview" style={s.button}>
        <Ionicons name="chevron-back" size={22} color={colors.ink}/><Text style={s.label}>{retake?'Review':'Details'}</Text>
      </Pressable>
      <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      <Pressable onPress={toggle} accessibilityRole="button" accessibilityLabel={offset?'Zoom out':'Zoom in'} style={s.button}>
        <Ionicons name={offset?'remove-circle-outline':'add-circle-outline'} size={26} color={colors.ink}/>
      </Pressable>
    </View>
    <View style={s.stage} accessible accessibilityRole="button" onAccessibilityTap={toggle}
      accessibilityLabel={title+(offset?', tap to zoom out':', tap to zoom in')}
      onLayout={({nativeEvent:{layout}})=>{setBox({w:layout.width,h:layout.height});setOffset(null);}}
      {...handlers}>
      <Image pointerEvents="none" source={photo as ImageSource} cachePolicy="none" contentFit="contain"
        style={{width:rotated?h:w,height:rotated?w:h,transform:[
          {translateX:offset?.x??0},{translateY:offset?.y??0},{scale:offset?k:1},{rotate:turns*90+'deg'},
        ]}}/>
    </View>
    <Text style={[s.label,{textAlign:'center',marginTop:8}]}>{offset?'Drag to move · Tap to fit':'Tap to zoom'}</Text>
    {remove&&retake&&<View style={[s.row,{justifyContent:'space-between'}]}>
      <Pressable style={s.button} accessibilityRole="button" accessibilityLabel="Delete photo" onPress={remove}>
        <Ionicons name="trash-outline" size={19} color="#934952"/><Text style={[s.label,{color:'#934952'}]}>Delete photo</Text>
      </Pressable>
      <Pressable style={[s.button,s.retake,{borderColor:accent()}]} accessibilityRole="button" onPress={retake}>
        <Ionicons name="camera-outline" size={21} color={accent()}/><Text style={[s.label,{color:accent()}]}>Retake</Text>
      </Pressable>
    </View>}
  </View>;
}
const s=StyleSheet.create({
  wrap:{flex:1,backgroundColor:colors.paper},
  row:{flexDirection:'row',alignItems:'center',paddingHorizontal:13,paddingVertical:8,gap:6},
  title:{fontFamily:fonts.serif,fontSize:25,color:colors.ink,flex:1,textAlign:'center'},
  button:{minWidth:52,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
  retake:{paddingHorizontal:15,borderRadius:24,borderWidth:1},
  label:{fontFamily:fonts.sans,color:colors.ink,fontSize:15},
  stage:{flex:1,alignItems:'center',justifyContent:'center',overflow:'hidden',backgroundColor:'#30231f',...({touchAction:'none'} as object)},
});
