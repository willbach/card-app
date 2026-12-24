import React,{createContext,forwardRef,useContext,useEffect,useRef,useState} from 'react';
import {Keyboard,Platform,ScrollView,TextInput,View,type ScrollViewProps} from 'react-native';
import {fieldScroll,keyboardOverlap} from '../lib/keyboardLayout';

const Typing=createContext(false);
export const useKeyboardTyping=()=>useContext(Typing);

// One boundary per native window. Measure the unpadded window, never a form
// below the header. adjustResize may already have removed the entire IME.
export function KeyboardViewport({children}:{children:React.ReactNode}){
  if(Platform.OS==='web')return <>{children}</>;
  return <NativeViewport>{children}</NativeViewport>;
}
function NativeViewport({children}:{children:React.ReactNode}){
  const [height,measure]=useState(0);
  const [top,setTop]=useState(()=>Keyboard.metrics()?.screenY);
  useEffect(()=>{
    // On iOS resize as the keyboard starts moving. Confirm the final frame
    // after rotation, predictive bar changes or a cancelled dismissal.
    const willShow=Platform.OS==='ios'?Keyboard.addListener('keyboardWillShow',e=>setTop(e.endCoordinates.screenY)):null;
    const willHide=Platform.OS==='ios'?Keyboard.addListener('keyboardWillHide',()=>setTop(undefined)):null;
    const show=Keyboard.addListener('keyboardDidShow',e=>setTop(e.endCoordinates.screenY));
    const hide=Keyboard.addListener('keyboardDidHide',()=>setTop(undefined));
    setTop(Keyboard.metrics()?.screenY);
    return ()=>{willShow?.remove();willHide?.remove();show.remove();hide.remove();};
  },[]);
  return <View style={{flex:1,paddingBottom:keyboardOverlap(height,top)}} onLayout={e=>measure(e.nativeEvent.layout.height)}>
    <Typing.Provider value={top!==undefined}>
      <View style={{flex:1}}>{children}</View>
    </Typing.Provider>
  </View>;
}

// A form may focus before the window shrinks. Recheck after layout settles,
// using the scroll view's own bounds (including fixed headers and buttons).
const NativeScroll=forwardRef<ScrollView,ScrollViewProps>((props,ref)=>{
  const scroll=useRef<ScrollView|null>(null);
  const offset=useRef(0);
  const timer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const reveal=()=>{
    clearTimeout(timer.current);
    timer.current=setTimeout(()=>{
      const view=scroll.current;
      const host=view?.getNativeScrollRef();
      const input=TextInput.State.currentlyFocusedInput();
      if(!input||!host||!view)return;
      // Only the scroll view containing this input may move. Other pages can
      // remain mounted behind Settings or a native dialog.
      input.measureLayout(host,()=>host.measureInWindow((_,y,width,height)=>{
        if(!width||!height)return;
        input.measureInWindow((_,fieldY,fieldWidth,fieldHeight)=>{
          if(!fieldWidth||scroll.current!==view||TextInput.State.currentlyFocusedInput()!==input)return;
          const delta=fieldScroll(fieldY-y,fieldHeight,height);
          if(Math.abs(delta)>1)view.scrollTo({y:Math.max(0,offset.current+delta),animated:false});
        });
      }),()=>{});
    },80);
  };
  useEffect(()=>()=>clearTimeout(timer.current),[]);
  React.useImperativeHandle(ref,()=>scroll.current!);
  return <ScrollView {...props} ref={scroll} scrollEventThrottle={16}
    onScroll={e=>{offset.current=e.nativeEvent.contentOffset.y;props.onScroll?.(e);}}
    onFocus={e=>{props.onFocus?.(e);reveal();}}
    onLayout={e=>{props.onLayout?.(e);reveal();}}
    onScrollBeginDrag={e=>{clearTimeout(timer.current);props.onScrollBeginDrag?.(e);}}/>;
});
export const FormScrollView=Platform.OS==='web'?ScrollView:NativeScroll;
