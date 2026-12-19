import {useAuth} from '@clerk/clerk-expo';
import {resumeProfiles} from '../src/fold/tourMessage';
import { useEffect, useRef, useState } from 'react';
import { Redirect } from 'expo-router';
import { View, ActivityIndicator, Platform, Text } from 'react-native';
import { useAuthContext } from '../src/context/AuthContext';
import { colors } from '../src/constants/theme';

export default function Index() {
  if (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) return <AuthenticatedIndex />;
  if (__DEV__) return <Redirect href="/preview" />;
  return <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
    <Text>Sign-in is unavailable. Please check the account configuration.</Text>
  </View>;
}

function AuthenticatedIndex() {
  const { isLoaded, isSignedIn } = useAuthContext();
  const {sessionId}=useAuth();
  const [profileRef]=useState(()=>Platform.OS==='web'&&typeof window!=='undefined'
    ? new URLSearchParams(window.location.search).get('profileSetup'):null);
  useEffect(()=>{
    if(!profileRef||!isLoaded||!isSignedIn||!sessionId)return;
    try{resumeProfiles(sessionId,profileRef,window.sessionStorage);}
    catch{ /* Storage can be disabled during a browser redirect. */ }
  },[profileRef,isLoaded,isSignedIn,sessionId]);

  // On native, give Clerk extra time to restore session from SecureStore
  const [nativeGracePeriodDone, setNativeGracePeriodDone] = useState(
    Platform.OS === 'web'
  );
  const gracePeriodRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    if (isSignedIn) {
      setNativeGracePeriodDone(true);
      return;
    }
    gracePeriodRef.current = setTimeout(() => {
      setNativeGracePeriodDone(true);
    }, 1500);
    return () => {
      if (gracePeriodRef.current) clearTimeout(gracePeriodRef.current);
    };
  }, [isLoaded, isSignedIn]);

  // Show loading while Clerk initializes
  if (!isLoaded) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (isSignedIn) {
    return <Redirect href="/collection" />;
  }

  // On native, wait for grace period
  if (!nativeGracePeriodDone) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <Redirect href="/(auth)/sign-in" />;
}
