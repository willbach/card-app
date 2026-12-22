import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import {redeemPending} from '../fold/promotions';
import {Alert,Platform,AppState} from 'react-native';
import {tracking} from '../lib/tourTracking';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { setAuthToken, setAuthTokenGetter, setOnUnauthorized } from '../lib/api';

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
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, sessionId, signOut, getToken } = useAuth();
  const { user } = useUser();
  const [tokenOwner, setTokenOwner] = useState<string|null>();

  // Use a ref for the signOut function so the 401 handler always has the latest
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  // Register 401 handler
  const refreshingRef = useRef(false);
  useEffect(() => {
    setOnUnauthorized(async () => {
      if (refreshingRef.current) return;
      refreshingRef.current = true;
      try {
        const freshToken = await getToken({ skipCache: true });
        if (freshToken) {
          setAuthToken(freshToken);
          refreshingRef.current = false;
          return;
        }
      } catch {
        // Token refresh failed
      }
      console.warn('[Auth] 401 -- session expired, signing out');
      setAuthToken(null);
      setAuthTokenGetter(null);
      signOutRef.current();
      refreshingRef.current = false;
    });
    return () => setOnUnauthorized(null);
  }, [getToken]);

  // Keep the API client's auth token in sync with Clerk
  useEffect(() => {
    let active=true;
    const syncToken = async () => {
      if (isSignedIn) {
        try {
          const token = await getToken();
          if (!active) return;
          setAuthToken(token);
          setAuthTokenGetter(async () => {
            try {
              return await getToken();
            } catch {
              return null;
            }
          });
          setTokenOwner(userId ?? null);
        } catch (e) {
          if (!active) return;
          setAuthToken(null);
          setAuthTokenGetter(null);
          setTokenOwner(userId ?? null);
        }
      } else {
        setAuthToken(null);
        setAuthTokenGetter(null);
        setTokenOwner(userId ?? null);
      }
    };

    if (isLoaded) {
      syncToken();
    }
    return ()=>{active=false;};
  }, [isLoaded, isSignedIn, userId, getToken]);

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

  const handleSignOut = async () => {
    if(userId){
      try{await (await import('../fold/reminderApi')).unregister(userId);}
      catch{ /* A network outage must never prevent signing out. */ }
    }
    setAuthToken(null);
    setAuthTokenGetter(null);
    await signOut();
  };

  const value: AuthContextType = {
    isLoaded: isLoaded && tokenOwner===(userId??null),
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
