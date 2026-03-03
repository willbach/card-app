import { useEffect, useRef, useState } from 'react';
import { Redirect } from 'expo-router';
import { View, ActivityIndicator, Platform } from 'react-native';
import { useAuthContext } from '../src/context/AuthContext';
import { colors } from '../src/constants/theme';

export default function Index() {
  let isLoaded = true;
  let isSignedIn = false;

  // On native, give Clerk extra time to restore session from SecureStore
  const [nativeGracePeriodDone, setNativeGracePeriodDone] = useState(
    Platform.OS === 'web'
  );
  const gracePeriodRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  try {
    const auth = useAuthContext();
    isLoaded = auth.isLoaded;
    isSignedIn = auth.isSignedIn;
  } catch {
    // AuthProvider not available, redirect to sign in
    return <Redirect href="/(auth)/sign-in" />;
  }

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
    return <Redirect href="/(tabs)" />;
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
