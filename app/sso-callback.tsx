import React, { useEffect } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useClerk } from '@clerk/clerk-expo';
import { colors, spacing, fonts } from '../src/constants/theme';

/**
 * SSO Callback page for OAuth redirect on web.
 * Clerk's OAuth flow redirects here after authentication,
 * then we redirect to the main app.
 */
export default function SSOCallbackScreen() {
  const router = useRouter();
  const clerk = useClerk();

  useEffect(() => {
    if (Platform.OS !== 'web') { router.replace('/'); return; }
    void clerk.handleRedirectCallback({signInFallbackRedirectUrl:'/',signUpFallbackRedirectUrl:'/'})
      .catch(()=>router.replace('/(auth)/sign-in'));
  }, [clerk, router]);

  return (
    <View style={styles.container}>
       {Platform.OS==='web' && <View nativeID="clerk-captcha"/>}
      <ActivityIndicator size="large"  color={colors.primary} />
      <Text style={styles.text}>Completing sign in...</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  text: {
    marginTop: spacing.md,
    fontSize: fonts.sizes.md,
    color: colors.textSecondary,
  },
});
