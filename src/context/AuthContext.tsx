import React, { createContext, useContext, useEffect, useLayoutEffect, useState, useRef } from 'react';
import {redeemPending} from '../fold/promotions';
import {Alert,Platform,AppState} from 'react-native';
import {tracking} from '../lib/tourTracking';
import { useAuth, useUser } from '@clerk/clerk-expo';
import {bindSession} from '../lib/api';
import {deletionNotice} from '../lib/accountDeletion';

interface AuthContextType {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
    imageUrl: string | null;
  } | null;
  signOut: (options?:{deleted:boolean}) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, sessionId, signOut, getToken } = useAuth();
  const { user } = useUser();
  const [bound,setBound]=useState<string|null>();
  const live=useRef<string|null>(null);

  const handleSignOut = async (options?:{deleted:boolean}) => {
    if(!sessionId||!userId||live.current!==sessionId)return;
    try{
      const reminders=await import('../fold/reminderApi');
      if(live.current!==sessionId)return;
      if(options?.deleted)await reminders.forgetRegistration(userId);
      else await reminders.unregister(userId);
    }catch{ /* Local cleanup or a network outage must never prevent signing out. */ }
    if(live.current===sessionId)await signOut({sessionId});
  };

  // Bind the getter before presenting the collection. Token refreshes are
  // lazy, so a failed first request can retry without remounting navigation.
  useLayoutEffect(()=>{
    if(!isLoaded)return;
    if(!isSignedIn||!userId||!sessionId){
      setBound(null);
      return;
    }
    live.current=sessionId;
    const unbind=bindSession({
      userId,sessionId,
      getToken:fresh=>getToken({skipCache:fresh}),
      onBlocked(){
        if(live.current!==sessionId)return;
        void tracking.reset().catch(()=>{});
        if(Platform.OS==='web')window.alert(deletionNotice);
        else Alert.alert('Deletion in progress',deletionNotice);
        void handleSignOut({deleted:true}).catch(()=>{
          if(live.current!==sessionId)return;
          const message='Please sign out in Settings and try again in a few minutes.';
          if(Platform.OS==='web')window.alert(message);
          else Alert.alert('Could not sign out',message);
        });
      }
    });
    setBound(sessionId);
    return ()=>{live.current=null;unbind();};
  },[isLoaded,isSignedIn,userId,sessionId]);

  useEffect(()=>{
    if(!isLoaded)return;
    if(isSignedIn)void tracking.finish();
    const flush=()=>void tracking.sync(false,isSignedIn && userId?{id:userId,token:()=>getToken()}:undefined);
    flush();
    const subscription=AppState.addEventListener('change',state=>{if(state==='active')flush();});
    return ()=>subscription.remove();
  },[isLoaded,isSignedIn,userId,getToken]);

  useEffect(()=>{
    if(!isSignedIn||!sessionId||Platform.OS==='web')return;
    let active=true;
    async function apply(){
      if(!active)return;
      try{
        const offer=await redeemPending(sessionId!,getToken);
        if(!active)return;
        if(offer==='free')Alert.alert('Free membership activated','Your account has free access. No payment is needed.');
        if(offer==='restricted')Alert.alert('Test account required','Free codes are available only for approved test accounts.');
        if(offer==='invalid')Alert.alert('Code unavailable','This code is no longer active. Please contact support.');
      }catch{
        if(active)Alert.alert('Couldn’t save your code','Check your connection and try again.',[
          {text:'Close'},{text:'Retry',onPress:()=>void apply()}
        ]);
      }
    }
    void apply();
    return ()=>{active=false;};
  },[isSignedIn,sessionId,getToken]);

  const value: AuthContextType = {
    isLoaded: isLoaded && (isSignedIn ? !!sessionId&&bound===sessionId : bound===null),
    isSignedIn: isSignedIn ?? false,
    userId: userId ?? null,
    user: user ? {
      id: user.id,
      email: user.primaryEmailAddress?.emailAddress ?? null,
      firstName: user.firstName,
      lastName: user.lastName,
      imageUrl: user.imageUrl,
    } : null,
    signOut: handleSignOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
