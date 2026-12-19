import {useCallback,useLayoutEffect,useRef} from 'react';
import {BackHandler,Platform} from 'react-native';
import {useFocusEffect} from 'expo-router';

// Only the focused route can consume Back. A false result lets Expo Router
// pop a normal route, or Android leave the app at the root.
export function useAndroidBack(handle:()=>boolean,enabled=true){
  const current=useRef(handle);
  useLayoutEffect(()=>{current.current=handle;},[handle]);
  useFocusEffect(useCallback(()=>{
    if(Platform.OS!=='android'||!enabled)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>current.current());
    return ()=>subscription.remove();
  },[enabled]));
}
