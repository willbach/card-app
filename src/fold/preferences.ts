import {useSyncExternalStore,useLayoutEffect} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {preferenceStore} from './preferenceStore';

// Notify the collection root so the navigation
// bar and any open screen update together, without remounting an active draft.
export let preferences = {reduceMotion:false, suggestions:false, theme:0};
const listeners = new Set<()=>void>();
const subscribe = (notify:()=>void)=>{
  listeners.add(notify);
  return ()=>{listeners.delete(notify);};
};
const snapshot=()=>preferences;
export function usePreferences(){
  return useSyncExternalStore(subscribe,snapshot,snapshot);
}
const store=preferenceStore(AsyncStorage,value=>{
  preferences=value;
  listeners.forEach(notify=>notify());
});
export const updatePreferences=store.change;
export const savePreferences=store.save;
export function useAccountPreferences(scope?:string){
  useLayoutEffect(()=>store.attach(scope),[scope]);
  return usePreferences();
}

const colors=['#9E5259','#576849','#493324'];
export const accent=()=>colors[preferences.theme];
export const filled=()=>({backgroundColor:accent(),borderColor:accent()});
export const tinted=()=>({backgroundColor:accent()+'12',borderColor:accent()});
