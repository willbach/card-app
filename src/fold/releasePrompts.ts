import {useEffect,useState} from 'react';
import {Alert,AppState,Linking,Platform} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {day,newer,releaseDue,reviewDue,updateDue} from './releasePolicy';

const store=Platform.OS==='ios'?requireOptionalNativeModule<{
  version:string;country:string;requestReview():Promise<boolean>;
}>('FoldStore'):null;
const id='6849553481';
const prefix='foldkeep.release.';
const read=(key:string)=>AsyncStorage.getItem(prefix+key);
const write=(key:string,value:string|number)=>AsyncStorage.setItem(prefix+key,String(value));
let queue=Promise.resolve();
function serial(job:()=>Promise<void>){
  queue=queue.then(job).catch(()=>{}); // Optional prompts must never block the collection.
}
export function openedMemory(){
  if(store?.version)serial(async()=>write('opens',Math.min(50,Number(await read('opens'))+1)));
}

// Cache Apple's public release notes so an update can be explained offline.
async function lookup(signal:AbortSignal){
  const country=store?.country?.match(/^[a-z]{2}$/i)?.[0]??'US';
  const response=await fetch('https://itunes.apple.com/lookup?id='+id+'&country='+country,{signal});
  if(!response.ok)return;
  const app=(await response.json()).results?.[0];
  if(app?.bundleId!=='com.williamgalebach.foldandkeep'||typeof app.version!=='string')return;
  if(typeof app.releaseNotes==='string'&&app.releaseNotes.trim())
    await write('notes.'+app.version,app.releaseNotes.trim());
  await write('latest',app.version);
  await write('checked',Date.now());
}
let lastPrompt=0;
export function useReleasePrompts(eligible:boolean){
  const [active,setActive]=useState(AppState.currentState==='active');
  useEffect(()=>{
    if(!store?.version)return;
    const sub=AppState.addEventListener('change',s=>setActive(s==='active'));
    return ()=>sub.remove();
  },[]);
  useEffect(()=>{
    if(!store?.version||!eligible||!active)return;
    const version=store.version;
    const controller=new AbortController();
    const timer=setTimeout(()=>serial(async()=>{
      const now=Date.now();
      if(now-lastPrompt<60000||controller.signal.aborted)return;
      const previous=await read('installed');
      if(!previous)await write('installed',version);
      const upgrade=releaseDue(previous,version);
      if((upgrade&&!await read('notes.'+version))||now-Number(await read('checked'))>=day){
        const timeout=setTimeout(()=>controller.abort(),6000);
        try{await lookup(controller.signal);}catch{}finally{clearTimeout(timeout);}
      }
      const latest=await read('latest')??'';
      const notes=await read('notes.'+version);
      const nextNotes=await read('notes.'+latest);
      const update=updateDue(Number(await read('offered')),now);
      const review=reviewDue(Number(await read('opens')),Number(await read('asked')),await read('reviewVersion')??'',version,now);
      if(controller.signal.aborted||AppState.currentState!=='active')return;
      if(upgrade&&notes){
        lastPrompt=now;
        Alert.alert('What’s new in Fold & Keep '+version,notes,[{text:'Continue'}]);
        await write('installed',version);
      }else if(newer(latest,version)&&update){
        lastPrompt=now;
        Alert.alert('Fold & Keep '+latest+' is available',nextNotes??'See what’s new on the App Store.',[
          {text:'Later',style:'cancel'},
          {text:'Update',onPress:()=>{void Linking.openURL('https://apps.apple.com/app/id'+id).catch(()=>{});}}
        ]);
        await write('offered',now);
      }else if(review&&!newer(latest,version)&&!upgrade&&await store.requestReview()){
        lastPrompt=now;
        await Promise.all([write('opens',0),write('asked',now),write('reviewVersion',version)]);
      }
    }),2000);
    return ()=>{clearTimeout(timer);controller.abort();};
  },[active,eligible]);
}
