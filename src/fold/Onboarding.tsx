import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Image,Pressable,StyleSheet,Text,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {FinalStep} from './tourMessage';
import TourFrame from './TourFrame';
import {colors,fonts,fontFiles,images} from './shared';
import {useFonts} from 'expo-font';

import {seenKey} from '../lib/onboardingExperiment';
import {compareTours,tracking} from '../lib/tourTracking';
type Stage='loading'|'choose'|'A'|'B'|'returning';

export default function Onboarding({account}:{account:(final:FinalStep|undefined,replay?:()=>void,previous?:()=>void)=>React.ReactNode}){
  // Keep the walkthrough mounted behind the account form so Back restores
  // the exact step and answers. Only the account form handles Back while open.
  const [form,setForm]=useState<{final?:FinalStep}|null>(null);
  const [stage,setStage]=useState<Stage>(compareTours?'choose':'loading');
  useEffect(()=>{
    if(compareTours)return;
    let active=true;
    tracking.start().then(value=>{if(active)setStage(value);})
      .catch(()=>{if(active)setStage('A');});
    return ()=>{active=false;};
  },[]);
  function finish(step?:FinalStep){
    setForm({final:step});
    if(!compareTours){
      void AsyncStorage.setItem(seenKey,'1').catch(()=>{});
      void tracking.sync(true);
    }
  }
  if(stage==='returning')return <>{account(undefined)}</>;
  const replay=compareTours?()=>{setForm(null);setStage('choose');}:undefined;
  return <>
    <SafeAreaView style={[s.page,!!form&&{display:'none'}]}>
      {stage==='loading'?<ActivityIndicator color="#B25056" style={{flex:1}}/>:
        stage==='choose'?<Chooser choose={setStage}/>:
        <TourFrame hidden={!!form} onRootBack={replay} shown={()=>void tracking.sync(true)} html={require('./tour.generated.json').html
          .replace('__VARIANT__',stage).replace('__PREVIEW_REVIEWS__',compareTours?'yes':'no')} done={finish}/>}
    </SafeAreaView>
    {form&&account(form.final,replay,()=>setForm(null))}
  </>;
}

function Chooser({choose}:{choose:(variant:'A'|'B')=>void}){
  useFonts(fontFiles);
  return <View style={s.center}>
    <Image source={images.icon} style={{width:84,height:84,borderRadius:18}}/>
    <Text style={s.title}>Fold &amp; Keep</Text>
    <Text style={s.copy}>Choose a walkthrough to test.</Text>
    {(['A','B'] as const).map(v=>
      <Pressable key={v} accessibilityRole="button" onPress={()=>choose(v)}
        style={({pressed})=>[s.button,{opacity:pressed?0.8:1}]}>
        <Text style={s.buttonTitle}>Onboarding {v}</Text>
        <Text style={s.caption}>{v==='A'?'No paywall':'Reviews and paywall'}</Text>
      </Pressable>)}
    <Text style={s.copy}>Both end with real account creation or sign-in. No payment or trial will start.</Text>
  </View>;
}
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.paper},
  center:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:26,gap:16,maxWidth:460,width:'100%',alignSelf:'center'},
  title:{fontFamily:fonts.serif,fontSize:38,color:colors.ink},
  copy:{fontFamily:fonts.sans,fontSize:15,lineHeight:21,textAlign:'center',color:'#674d44'},
  button:{width:'100%',padding:17,backgroundColor:'#F7E5DF',borderRadius:18,alignItems:'center',gap:4},
  buttonTitle:{fontFamily:fonts.serif,fontSize:27,color:'#873C45'},
  caption:{fontFamily:fonts.sans,fontSize:14,color:colors.ink},
});
