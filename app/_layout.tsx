import React from 'react';
import { View, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { ClerkProvider, ClerkLoaded } from '@clerk/clerk-expo';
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

export default function RootLayout() {
  if (!CLERK_PUBLISHABLE_KEY) {
    // In development without Clerk key, render without auth
    return (
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
        <SafeAreaProvider>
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
        </SafeAreaProvider>
      </GestureHandlerRootView>
    );
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} tokenCache={tokenCache}>
        <ClerkLoaded>
          <SafeAreaProvider>
            <AuthProvider>
              <ToastProvider>
                <StatusBar style="dark" />
                <AccountRoutes/>
              </ToastProvider>
            </AuthProvider>
          </SafeAreaProvider>
        </ClerkLoaded>
      </ClerkProvider>
    </GestureHandlerRootView>
  );
}

function AccountRoutes(){
  const {isLoaded,isSignedIn,userId}=useAuthContext();
  if(!isLoaded)return <ActivityIndicator style={{flex:1}}/>;
  return <Stack key={userId??'guest'} screenOptions={{headerShown:false}}>
    <Stack.Screen name="index"/>
    <Stack.Screen name="home"/>
    <Stack.Screen name="sso-callback"/>
    <Stack.Protected guard={!isSignedIn}><Stack.Screen name="(auth)"/><Stack.Screen name="demo"/></Stack.Protected>
    <Stack.Protected guard={isSignedIn}>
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
