import {useEffect,useRef,useState} from 'react';
import {Alert,Linking} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as device from './deviceReminders';

// The decision is device-specific. A declined prompt must not be replayed
// whenever a date changes. Settings is always an explicit way to reconsider.
export function useNotificationPrompt(scope:string,native:boolean,ready:boolean,enabled:boolean,
  granted:boolean|undefined,enable:(value:boolean)=>void,refresh:()=>void){
  const key='foldkeep.notificationPrompt.'+scope;
  const offered=useRef(false);
  const mounted=useRef(false);
  const [busy,wait]=useState(false);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;};
  },[]);
  const remember=()=>{
    offered.current=true;
    void AsyncStorage.setItem(key,'1').catch(()=>{});
  };
  const request=async()=>{
    if(!native||busy||!mounted.current)return;
    remember();
    wait(true);
    try{
      const allowed=await device.permission(true);
      if(!mounted.current)return;
      if(allowed){
        if(enabled)refresh();else enable(true);
      }else Alert.alert('Notifications are off','Your reminders are still in the app. You can allow notifications in device settings.',[
        {text:'Not now',style:'cancel'},{text:'Open settings',onPress:()=>void Linking.openSettings()}]);
    }catch{
      if(mounted.current)Alert.alert('Notifications unavailable','Your reminders are still in the app. Try again in Settings.');
    }finally{if(mounted.current)wait(false);}
  };
  const prompt=async()=>{
    if(!native||!ready||offered.current||busy||enabled&&granted!==false)return;
    offered.current=true;
    if(await AsyncStorage.getItem(key).catch(()=>null)||!mounted.current)return;
    remember();
    Alert.alert('Allow reminder notifications?',
      'Get a notification when it’s time to send a card or write a thank-you. You can set the time for all reminders in Settings.',[
        {text:'Not now',style:'cancel'},{text:'Allow notifications',onPress:()=>void request()}]);
  };
  return {prompt,request,busy,disable:()=>{remember();enable(false);}};
}
