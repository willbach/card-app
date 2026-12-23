import {useReleasePrompts} from './releasePrompts';
import React,{createContext,useCallback,useContext,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,type ViewProps} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Defs,Mask,Rect} from 'react-native-svg';
import {useAndroidBack} from './useAndroidBack';
import {colors,fonts} from './shared';
import {accent} from './preferences';
import {useBook} from './Drafts';
import {tracking} from '../lib/tourTracking';
import {hintHistory,spotlight} from './hintState';

const tips={
  sample:'Open this sample card and swipe left to turn the pages.',
  demoAdd:'Tap + to scan a card or artwork.',
  home:'Save your first memory',
  scan:'Choose Greeting card to capture the cover and inside pages, or Artwork to save a drawing or painting.',
  cards:'Search by name, title or album. Use the filters to see just cards, artwork or favorites.',
  albums:'Start a card or artwork album here. You can choose a cover and add memories later.',
  people:'Tap a name to see your cards together. Pin someone to keep them at the top.',
  settings:'Turn on child profiles to create a section for each child in Albums.',
  sending:'Open a list to add recipients from People and track which cards you’ve sent.',
  thanks:'Switch between notes you still need to write and the ones you’ve sent.',
  viewer:'Edit details to change names and albums. Edit scans to retake or crop a page.',
  details:'Tap the preview to see the full memory. Save changes when you finish editing.',
};
type Screen=keyof typeof tips;
const history=hintHistory(AsyncStorage);
export function useSampleWalkthrough(demo:boolean){
  const skipSwipe=useRef(false);
  const [turned,setTurned]=useState<boolean|null>(null);
  useEffect(()=>{
    if(!demo)return;
    let active=true;
    void Promise.all([tracking.assignment(),history.unseen('demo','turned')]).then(([variant,unseen])=>{
      if(!active)return;
      skipSwipe.current=variant==='A';
      setTurned(current=>current??(skipSwipe.current||!unseen));
    });
    return ()=>{active=false;};
  },[demo]);
  const complete=useCallback(()=>{
    history.shown('demo','turned');
    setTurned(true);
  },[]);
  const [replays,setReplays]=useState(0);
  const replay=useCallback(async()=>{
    setTurned(null);
    await history.resetWalkthrough();
    setReplays(count=>count+1);
    setTurned(skipSwipe.current);
  },[]);
  return {turned,complete,replay,replays};
}
type Target={screen:Screen;view:View;message?:string;direct?:boolean};
type Register=(target:Target|null)=>void;
const Context=createContext<{screen:string;register:Register}|null>(null);

// Measure native controls, including their scroll offsets, instead of assuming a phone size.
export function HintTarget({screen,message,direct,...props}:ViewProps & Omit<Target,'view'>){
  const host=useContext(Context);
  const register=host?.screen===screen?host.register:undefined;
  const ref=useRef<View>(null);
  const attach=useCallback(()=>{
    if(register&&ref.current)register({screen,view:ref.current,message,direct});
  },[register,screen,message,direct]);
  useLayoutEffect(()=>{
    attach();
    return ()=>register?.(null);
  },[attach,register]);
  return <View {...props} ref={ref} collapsable={false} onLayout={attach}/>;
}

type Bounds=NonNullable<ReturnType<typeof spotlight>>;
type Layout={hole:Bounds|null;width:number;height:number;target:Target};

export function HintLayer({scope,screen,children,startScan}:{
  scope:string;screen:string;children:React.ReactNode;startScan:()=>void;
}){
  const hintScope=process.env.EXPO_PUBLIC_SANDBOX_PURCHASES==='1'&&screen==='home'?scope+'.homeBubble':scope;
  const root=useRef<View>(null);
  const [target,register]=useState<Target|null>(null);
  const [layout,setLayout]=useState<Layout|null>(null);
  const {width,height,fontScale}=useWindowDimensions();
  const {top,bottom}=useSafeAreaInsets();
  const book=useBook();
  useSyncExternalStore(book.subscribe,book.read);
  const ready=!book.cloud||!['home','cards','people','albums'].includes(screen)||
    (book.catalogReady&&!book.listing&&!book.listError);
  const active=target?.screen===screen&&ready?target:null;
  const displayed=useRef<Screen|null>(null);
  const dismiss=useCallback(()=>{displayed.current=null;setLayout(null);},[]);
  useLayoutEffect(()=>{
    setLayout(null);
    if(!active)return;
    let cancelled=false;
    const measure=()=>root.current?.measureInWindow((x,y,w,h)=>{
      if(cancelled||!w||!h)return;
      active.view.measureInWindow((tx,ty,tw,th)=>{
        if(cancelled||!tw||!th)return;
        // A draft shelf or large text can put the Home button behind the tab bar.
        const clipped=active.direct && (ty<y+top+80 || ty+th>y+h-bottom-70);
        const hole=clipped?null:spotlight({x,y,width:w,height:h},{x:tx,y:ty,width:tw,height:th});
        setLayout({hole,width:w,height:h,target:active});
      });
    });
    const timer=setTimeout(async()=>{
      if(displayed.current!==active.screen && !await history.unseen(hintScope,active.screen))return;
      if(!cancelled)measure();
    },120);
    return ()=>{cancelled=true;clearTimeout(timer);};
  },[active,hintScope,width,height,fontScale,top,bottom]);
  const visible=layout&&layout.target===active?layout:null;
  useReleasePrompts(book.cloud&&scope!=='demo'&&screen==='home'&&ready&&!visible);
  useEffect(()=>{
    if(!visible)return;
    displayed.current=visible.target.screen;
    history.shown(hintScope,visible.target.screen);
  },[visible,hintScope]);
  useLayoutEffect(()=>{displayed.current=null;},[screen,scope]);
  return <Context.Provider value={{screen,register}}>
    <View ref={root} collapsable={false} style={styles.root}>
      <View style={styles.root} onTouchStart={visible?dismiss:undefined}
        accessibilityElementsHidden={!!visible} importantForAccessibility={visible?'no-hide-descendants':'auto'}>
        {children}
      </View>
      {visible&&<HintOverlay layout={visible} dismiss={dismiss} startScan={()=>{dismiss();startScan();}}/>}
    </View>
  </Context.Provider>;
}

function HintOverlay({layout,dismiss,startScan}:{layout:Layout;dismiss:()=>void;startScan:()=>void}){
  const insets=useSafeAreaInsets();
  useAndroidBack(()=>{dismiss();return true;});
  const {target,width,height,hole}=layout;
  const home=target.screen==='home';
  const id='hint-'+target.screen;
  const above=hole&&hole.top>height-hole.top-hole.height;
  const edge=hole?(above?height-hole.top:hole.top+hole.height)+14:0;
  const floating=!hole||height-edge-(above?insets.top:insets.bottom)<145;
  const message=target.message??tips[target.screen];
  const direct=home&&hole&&target.direct&&hole.height>=48;
  const radius=home?30:16;
  return <View pointerEvents="box-none" style={StyleSheet.absoluteFill} accessibilityViewIsModal onAccessibilityEscape={dismiss}>
    <Svg width={width} height={height} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs><Mask id={id} x={0} y={0} width={width} height={height} maskUnits="userSpaceOnUse">
        <Rect width={width} height={height} fill="white"/>
        {hole&&<Rect x={hole.left} y={hole.top} width={hole.width} height={hole.height} rx={radius} fill="black"/>}
      </Mask></Defs>
      <Rect width={width} height={height} fill="#24150F" opacity={0.74} mask={'url(#'+id+')'}/>
      {hole&&<Rect x={hole.left} y={hole.top} width={hole.width} height={hole.height} rx={radius}
        stroke="#FFF4E4" strokeWidth={2} fill="none"/>}
    </Svg>
    {/* Outside taps dismiss. The opening leaves the real controls interactive. */}
    {(hole?[
      {top:0,left:0,right:0,height:hole.top},
      {top:hole.top+hole.height,bottom:0,left:0,right:0},
      {top:hole.top,height:hole.height,left:0,width:hole.left},
      {top:hole.top,height:hole.height,left:hole.left+hole.width,right:0},
    ]:[StyleSheet.absoluteFillObject]).map((area,i)=>
      <Pressable key={i} accessible={false} onPress={dismiss} style={[{position:'absolute'},area]}/>)}
    {hole&&target.screen==='demoAdd'&&<Pressable accessibilityRole="button"
      accessibilityLabel="Add a memory" style={[{position:'absolute'},hole]} onPress={startScan}/>}
    {direct?<>
      <View pointerEvents="none" style={[styles.position,{bottom:height-hole.top+14,left:hole.left,right:width-hole.left-hole.width}]}>
        <View style={[styles.pointer,{bottom:-6,backgroundColor:'white'}]}/>
        <Text style={[styles.text,styles.bubble]} maxFontSizeMultiplier={1.4}>Add a card here</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={message} accessibilityHint="Add a card here" onPress={startScan}
        style={[{position:'absolute'},hole]}/>
    </>:
      <View pointerEvents="box-none" style={[styles.position,floating?{top:0,bottom:0,justifyContent:'center'}:above?{bottom:edge}:{top:edge}]}>
        {!floating&&<View pointerEvents="none" style={[styles.pointer,{backgroundColor:home?accent():colors.paper},above?{bottom:-6}:{top:-6}]}/>}
        {home?<Pressable accessibilityRole="button" onPress={startScan} style={[styles.start,{backgroundColor:accent()}]}>
          <Text style={[styles.text,{color:'white'}]}>{message}</Text>
        </Pressable>:<View style={[styles.note,{maxHeight:(floating?height-insets.top-insets.bottom:height-edge-(above?insets.top:insets.bottom))-12}]}>
          <ScrollView bounces={false}><Text accessibilityLiveRegion="polite" style={styles.text}>{message}</Text></ScrollView>
          <Pressable accessibilityRole="button" onPress={dismiss} style={styles.done}>
            <Text style={[styles.text,{color:accent()}]}>Got it</Text>
          </Pressable>
        </View>}
      </View>}
  </View>;
}

const styles=StyleSheet.create({
  root:{flex:1},
  position:{position:'absolute',left:16,right:16,alignItems:'center'},
  pointer:{position:'absolute',width:15,height:15,transform:[{rotate:'45deg'}]},
  bubble:{overflow:'hidden',backgroundColor:'white',borderRadius:20,paddingVertical:11,paddingHorizontal:20},
  start:{paddingVertical:16,paddingHorizontal:24,borderRadius:32},
  note:{width:'100%',maxWidth:338,paddingHorizontal:20,paddingTop:18,paddingBottom:5,borderRadius:20,backgroundColor:colors.paper},
  text:{fontFamily:fonts.sans,fontSize:16,lineHeight:23,color:colors.ink,textAlign:'center'},
  done:{alignSelf:'center',minHeight:46,justifyContent:'center',paddingHorizontal:22},
});
