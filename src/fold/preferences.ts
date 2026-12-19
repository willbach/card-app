import {useSyncExternalStore} from 'react';

// Preferences are session-only. Notify the collection root so the navigation
// bar and any open screen update together, without remounting an active draft.
export let preferences = {reduceMotion:false, suggestions:true, theme:0};
const listeners = new Set<()=>void>();
const subscribe = (notify:()=>void)=>{
  listeners.add(notify);
  return ()=>{listeners.delete(notify);};
};
const snapshot=()=>preferences;
export function usePreferences(){
  return useSyncExternalStore(subscribe,snapshot,snapshot);
}
export function updatePreferences(patch:Partial<typeof preferences>){
  preferences={...preferences,...patch};
  listeners.forEach(notify=>notify());
}

const colors=['#9E5259','#576849','#493324'];
export const accent=()=>colors[preferences.theme];
export const filled=()=>({backgroundColor:accent(),borderColor:accent()});
export const tinted=()=>({backgroundColor:accent()+'12',borderColor:accent()});
