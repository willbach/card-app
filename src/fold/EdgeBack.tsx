import React,{createContext,useContext,useLayoutEffect,useRef} from 'react';
import {Platform,View,type ViewProps} from 'react-native';
import {Gesture,GestureDetector} from 'react-native-gesture-handler';
import {useAndroidBack} from './useAndroidBack';
import {edgeWidth,isBackSwipe} from './edgeSwipe';

type Back=()=>void;
const ActiveBack=createContext<React.RefObject<Back|null>|null>(null);

// Each mounted layer has its own handler. A hidden screen cannot take over
// the visible screen's gesture, even if its data changes in the background.
export function useEdgeBack(back:Back){
  const active=useContext(ActiveBack);
  useLayoutEffect(()=>{
    if(!active)return;
    active.current=back;
    return ()=>{if(active.current===back)active.current=null;};
  },[active,back]);
}

export function EdgeBack({back,enabled=true,...props}:ViewProps & {back?:Back;enabled?:boolean}){
  const active=useRef<Back|null>(null);
  const previous=()=>{
    const handler=active.current??back;
    if(!handler)return false;
    handler();
    return true;
  };
  useAndroidBack(previous,enabled);
  if(Platform.OS!=='ios')return <ActiveBack.Provider value={active}><View {...props}/></ActiveBack.Provider>;
  const pan=Gesture.Pan().enabled(enabled).runOnJS(true)
    .hitSlop({left:0,width:edgeWidth}).shouldCancelWhenOutside(false)
    .maxPointers(1).activeOffsetX(14).failOffsetX(-8).failOffsetY([-14,14])
    .onEnd((event,success)=>{
      if(success && isBackSwipe(event))previous();
    });
  return <ActiveBack.Provider value={active}>
    <GestureDetector gesture={pan}><View {...props} collapsable={false}/></GestureDetector>
  </ActiveBack.Provider>;
}
