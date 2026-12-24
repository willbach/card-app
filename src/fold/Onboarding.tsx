import React,{useEffect,useState} from 'react';
import {ActivityIndicator,Platform,StyleSheet,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {FinalStep} from './tourMessage';
import TourFrame from './TourFrame';
import Viewer from './Viewer';
import {Ionicons} from '@expo/vector-icons';
import {artworkExample,birthdayExample,colors,fontFiles} from './shared';
import {useFonts} from 'expo-font';

import {API_BASE_URL} from '../lib/api';
import {loadReviews,tourDocument} from '../lib/onboardingReviews';
import {tracking} from '../lib/tourTracking';
type Stage='loading'|'A'|'B'|'returning';

export default function Onboarding({account}:{account:(final:FinalStep|undefined,previous?:()=>void)=>React.ReactNode}){
  // Keep the walkthrough mounted behind the account form so Back restores
  // the exact step and answers. Only the account form handles Back while open.
  useFonts({...fontFiles,...Ionicons.font});
  const [reading,setReading]=useState<'artwork'|'card'|null>(null);
  const [form,setForm]=useState<{final?:FinalStep}|null>(null);
  const [stage,setStage]=useState<Stage>('loading');
  function reopenWelcome(){
    // There is no previous page on a cold sign-in. Reuse any existing
    // assignment without enrolling the visitor in another experiment.
    setStage('loading');
    void tracking.assignment().then(variant=>setStage(variant??'A'));
  }
  useEffect(()=>{
    let active=true;
    tracking.start().then(value=>{if(active)setStage(value);})
      .catch(()=>{if(active)setStage('A');});
    return ()=>{active=false;};
  },[]);
  // Freeze the document for this run so the step count and Back stay stable.
  const [html,setHtml]=useState<string|null>(null);
  useEffect(()=>{
    if(stage!=='A'&&stage!=='B')return;
    let active=true;
    loadReviews(API_BASE_URL).then(reviews=>{
      if(active)setHtml(tourDocument(require('./tour.generated.json').html,stage,reviews));
    });
    return ()=>{active=false;};
  },[stage]);
  function finish(step?:FinalStep){
    setForm({final:step});
    if(step)void tracking.finish();
    void tracking.sync(true);
  }
  if(stage==='returning')return <>{account(undefined,Platform.OS==='android'?reopenWelcome:undefined)}</>;
  // display:none can detach the iOS WebView and restart the tour on return.
  const covered=!!reading||!!form;
  return <View style={s.page}>
    <SafeAreaView style={s.page} pointerEvents={covered?'none':'auto'}
      accessibilityElementsHidden={covered} importantForAccessibility={covered?'no-hide-descendants':'auto'}>
      {!html?<ActivityIndicator color="#B25056" style={{flex:1}}/>:
        <TourFrame hidden={covered} openSample={kind=>setReading(kind??'card')} shown={()=>void tracking.sync(true)} html={html} done={finish}/>}
    </SafeAreaView>
    {reading&&<SafeAreaView style={s.overlay} accessibilityViewIsModal>
      <Viewer card={reading==='artwork'?artworkExample:birthdayExample} suspended={false} onClose={()=>setReading(null)}/>
    </SafeAreaView>}
    {form&&<View style={s.overlay} accessibilityViewIsModal>
      {account(form.final,()=>setForm(null))}
    </View>}
  </View>;
}

const s=StyleSheet.create({
  page:{flex:1,backgroundColor:colors.paper},
  overlay:{...StyleSheet.absoluteFillObject,backgroundColor:colors.paper},
});
