import React from 'react';
import {KeyboardViewport} from '../src/components/KeyboardViewport';
import {Platform} from 'react-native';
import {createAuthRoots} from '../src/lib/androidAuthRoots';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ClerkProvider } from '@clerk/clerk-expo';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as WebBrowser from 'expo-web-browser';
import { ToastProvider } from '../src/context/ToastContext';
import { AuthProvider, useAuthContext } from '../src/context/AuthContext';
import { tokenCache } from '../src/lib/tokenCache';
import { colors } from '../src/constants/theme';

// Complete OAuth session when popup redirects back to this app
WebBrowser.maybeCompleteAuthSession();

const CLERK_PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

export const unstable_settings = {
  initialRouteName: 'index',
};

const roots=createAuthRoots();

function AndroidAccountRoot(){
  const [id]=React.useState(()=>Symbol());
  const subscribe=React.useCallback((update:()=>void)=>roots.subscribe(id,update),[id]);
  const active=React.useSyncExternalStore(subscribe,()=>roots.active(id));
  React.useLayoutEffect(()=>{if(active)roots.mounted(id);},[id,active]);
  React.useEffect(()=>{
    if(active)return ()=>roots.released(id);
  },[id,active]);
  return active?<AccountRoot/>:null;
}

export default function RootLayout() {
  if(Platform.OS==='android'&&CLERK_PUBLISHABLE_KEY)return <AndroidAccountRoot/>;
  return <AccountRoot/>;
}

function AccountRoot(){
  if (!CLERK_PUBLISHABLE_KEY) {
    // In development without Clerk key, render without auth
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
        <KeyboardViewport><SafeAreaProvider>
          <ToastProvider>
            <StatusBar style="dark" />
            <Stack
              screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
              }}
            >
              <Stack.Screen name="index" />
              <Stack.Screen name="(auth)" options={{ headerShown: false }} />
              <Stack.Screen name="sso-callback" options={{ headerShown: false }} />
            </Stack>
          </ToastProvider>
        </SafeAreaProvider></KeyboardViewport>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} tokenCache={tokenCache}>
        <KeyboardViewport><SafeAreaProvider>
          <AuthProvider>
            <ToastProvider>
              <StatusBar style="dark" />
              <AccountRoutes/>
            </ToastProvider>
          </AuthProvider>
        </SafeAreaProvider></KeyboardViewport>
      </ClerkProvider>
    </GestureHandlerRootView>
  );
}

function AccountRoutes(){
  // Keep the root navigator mounted while Clerk changes sessions. The index
  // route waits for token setup. Protected screens leave the history on sign-out.
  const {isLoaded,isSignedIn}=useAuthContext();
  return <Stack screenOptions={{headerShown:false}}>
    <Stack.Screen name="index"/>
    <Stack.Screen name="home"/>
    <Stack.Screen name="sso-callback"/>
    <Stack.Protected guard={isLoaded && !isSignedIn}><Stack.Screen name="(auth)"/><Stack.Screen name="demo"/></Stack.Protected>
    <Stack.Protected guard={isLoaded && isSignedIn}>
      <Stack.Screen name="collection"/>
      <Stack.Screen name="settings"/>
      <Stack.Screen name="albums"/>
      <Stack.Screen name="events"/>
      <Stack.Screen name="preview"/>
      <Stack.Screen name="album/[id]"/>
      <Stack.Screen name="event/[id]"/>
      <Stack.Screen name="card/[id]"/>
      <Stack.Screen name="card/create"/>
      <Stack.Screen name="card/tag-organize"/>
    </Stack.Protected>
  </Stack>;
}
