import {useEffect,useRef,useState} from 'react';
import {AppState,Platform} from 'react-native';
import {useAuth} from '@clerk/clerk-expo';
import {adminUntil} from '../lib/admin';

const base=process.env.EXPO_PUBLIC_API_URL;
type Grant={user:string;session:string;until:number};

export function useAdmin(scope:string|null){
  const {userId,sessionId,getToken,isLoaded,isSignedIn}=useAuth();
  const tokenFn=useRef(getToken);
  tokenFn.current=getToken;
  const [grant,setGrant]=useState<Grant|null>(null);
  const user=isLoaded&&isSignedIn&&scope===userId?userId:null;
  useEffect(()=>{
    setGrant(null);
    if(!user||!sessionId||(!base&&!(Platform.OS==='web'&&base==='')))return;
    let active=true;
    let inFlight:AbortController|undefined;
    let refresh:ReturnType<typeof setTimeout>;
    let expiry:ReturnType<typeof setTimeout>;
    const clear=()=>{
      inFlight?.abort();
      clearTimeout(refresh);
      clearTimeout(expiry);
    };
    const check=async()=>{
      const controller=inFlight=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),10_000);
      const until=await adminUntil(base,user,sessionId,()=>tokenFn.current({skipCache:true}),controller.signal);
      clearTimeout(timeout);
      if(!active||controller!==inFlight)return;
      clearTimeout(expiry);
      const remaining=until-Date.now();
      if(remaining>0){
        setGrant({user,session:sessionId,until});
        expiry=setTimeout(()=>setGrant(null),remaining);
        refresh=setTimeout(check,Math.max(5000,remaining-12_000));
      }else{
        setGrant(null);
        refresh=setTimeout(check,120_000);
      }
    };
    const resume=(state:string)=>{
      clear();
      inFlight=undefined;
      setGrant(null);
      if(state==='active')void check();
    };
    const listener=AppState.addEventListener('change',resume);
    resume(AppState.currentState);
    return ()=>{active=false;listener.remove();clear()};
  },[user,sessionId]);
  return !!grant&&grant.user===user&&grant.session===sessionId&&grant.until>Date.now();
}
