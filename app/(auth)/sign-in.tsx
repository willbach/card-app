import React, { useState, useCallback, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ActivityIndicator, Platform, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useSSO, useSignIn, useSignUp, useAuth } from '@clerk/clerk-expo';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PageContainer } from '../../src/components/PageContainer';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

// Apple Logo Icon
function AppleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z"
        fill="#000000"
      />
    </Svg>
  );
}

// Google Logo Icon
function GoogleIcon({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

// Required for OAuth on native
WebBrowser.maybeCompleteAuthSession();

const getRedirectUrl = () => {
  if (Platform.OS === 'web') {
    return `${window.location.origin}/sso-callback`;
  }
  return 'card-app://home';
};

interface AuthButtonProps {
  title: string;
  onPress: () => void;
  icon: React.ReactNode;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
}

function AuthButton({ title, onPress, icon, disabled, variant = 'secondary' }: AuthButtonProps) {
  const isPrimary = variant === 'primary';
  return (
    <View
      style={[
        styles.authButton,
        isPrimary ? styles.authButtonPrimary : styles.authButtonSecondary,
        disabled && styles.authButtonDisabled,
      ]}
    >
      <Text
        onPress={disabled ? undefined : onPress}
        style={[styles.authButtonInner]}
      >
        <View style={styles.authButtonContent}>
          {icon}
          <Text style={[styles.authButtonText, isPrimary && styles.authButtonTextPrimary]}>
            {title}
          </Text>
        </View>
      </Text>
    </View>
  );
}

export default function SignInScreen() {
  const router = useRouter();
  const { isSignedIn, isLoaded: authLoaded } = useAuth();
  const { startSSOFlow } = useSSO();
  const { signIn, isLoaded: signInLoaded } = useSignIn();
  const { signUp, isLoaded: signUpLoaded } = useSignUp();

  const [email, setEmail] = useState('');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Redirect to home if already signed in
  useEffect(() => {
    if (authLoaded && isSignedIn) {
      router.replace('/(tabs)');
    }
  }, [authLoaded, isSignedIn, router]);

  const handleAppleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_apple',
        redirectUrl: getRedirectUrl(),
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      console.error('Apple SSO error:', err);
      setError(err.errors?.[0]?.message || 'Failed to sign in with Apple');
    } finally {
      setIsLoading(false);
    }
  }, [startSSOFlow, router]);

  const handleGoogleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: getRedirectUrl(),
      });
      if (createdSessionId && setActive) {
        await setActive({ session: createdSessionId });
        router.replace('/(tabs)');
      }
    } catch (err: any) {
      console.error('Google SSO error:', err);
      setError(err.errors?.[0]?.message || err.message || 'Failed to sign in with Google');
    } finally {
      setIsLoading(false);
    }
  }, [startSSOFlow, router]);

  const handleEmailSignIn = useCallback(async () => {
    if (!showEmailInput) {
      setShowEmailInput(true);
      return;
    }
    if (!email || !signInLoaded || !signUpLoaded) return;

    setIsLoading(true);
    setError(null);

    try {
      const signInAttempt = await signIn!.create({
        identifier: email,
      });

      const emailLinkFactor = signInAttempt.supportedFirstFactors?.find(
        (f) => f.strategy === 'email_link'
      );

      if (emailLinkFactor && 'emailAddressId' in emailLinkFactor) {
        await signIn!.prepareFirstFactor({
          strategy: 'email_link',
          emailAddressId: emailLinkFactor.emailAddressId,
          redirectUrl: Linking.createURL('/(tabs)', { scheme: 'card-app' }),
        });
        setError('Check your email for a sign-in link!');
      }
    } catch (err: any) {
      if (err.errors?.[0]?.code === 'form_identifier_not_found') {
        try {
          await signUp!.create({ emailAddress: email });
          await signUp!.prepareEmailAddressVerification({
            strategy: 'email_link',
            redirectUrl: Linking.createURL('/(tabs)', { scheme: 'card-app' }),
          });
          setError('Check your email for a verification link!');
        } catch (signUpErr: any) {
          setError(signUpErr.errors?.[0]?.message || 'Failed to create account');
        }
      } else {
        setError(err.errors?.[0]?.message || 'Failed to sign in');
      }
    } finally {
      setIsLoading(false);
    }
  }, [email, showEmailInput, signIn, signUp, signInLoaded, signUpLoaded]);

  return (
    <SafeAreaView style={styles.container}>
      <PageContainer>
        <View style={styles.content}>
          <View style={styles.innerContent}>
            {/* Logo Section */}
            <View style={styles.logoSection}>
              <Image
                source={require('../../assets/icon.png')}
                style={styles.logoImage}
              />
              <Text style={styles.appName}>Card Keeper</Text>
              <Text style={styles.tagline}>Save your greeting & holiday cards</Text>
            </View>

            {/* Error Message */}
            {error && (
              <View style={styles.errorSection}>
                <Text style={[styles.errorText, error.includes('Check your email') && styles.successText]}>
                  {error}
                </Text>
              </View>
            )}

            {/* Auth Buttons */}
            <View style={styles.buttonSection}>
              <AuthButton
                title="Continue with Apple"
                onPress={handleAppleSignIn}
                icon={<AppleIcon size={20} />}
                disabled={isLoading}
              />

              <AuthButton
                title="Continue with Google"
                onPress={handleGoogleSignIn}
                icon={<GoogleIcon size={20} />}
                disabled={isLoading}
              />

              {showEmailInput && (
                <TextInput
                  style={styles.emailInput}
                  placeholder="Enter your email"
                  placeholderTextColor={colors.textSecondary}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!isLoading}
                />
              )}

              <AuthButton
                title={isLoading ? 'Loading...' : (showEmailInput ? 'Send Magic Link' : 'Continue with Email')}
                onPress={handleEmailSignIn}
                icon={isLoading ? <ActivityIndicator size="small" color={colors.textPrimary} /> : <Ionicons name="mail-outline" size={20} color={colors.textPrimary} />}
                disabled={isLoading || (showEmailInput && !email)}
              />
            </View>

            {/* Terms */}
            <View style={styles.termsSection}>
              <Text style={styles.termsText}>
                By continuing, you agree to our{' '}
                <Text style={styles.termsLink}>Terms</Text> and{' '}
                <Text style={styles.termsLink}>Privacy Policy</Text>
              </Text>
            </View>
          </View>
        </View>
      </PageContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    flex: 1,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  innerContent: {
    width: '100%',
    maxWidth: 320,
  },
  logoSection: {
    alignItems: 'center',
    marginBottom: spacing.xl + spacing.md,
  },
  logoImage: {
    width: 144,
    height: 144,
    borderRadius: 36,
    marginBottom: -144 * 0.15,
  },
  appName: {
    fontSize: fonts.sizes.xxl,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  tagline: {
    fontSize: fonts.sizes.md,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  buttonSection: {
    gap: spacing.sm + 4,
    marginBottom: spacing.xl,
  },
  authButton: {
    borderRadius: borderRadius.md,
    overflow: 'hidden',
  },
  authButtonPrimary: {
    backgroundColor: colors.primary,
  },
  authButtonSecondary: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  authButtonDisabled: {
    opacity: 0.6,
  },
  authButtonInner: {
    width: '100%',
  },
  authButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm + 4,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  authButtonText: {
    fontSize: fonts.sizes.md,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  authButtonTextPrimary: {
    color: '#FFFFFF',
  },
  emailInput: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    fontSize: fonts.sizes.md,
    color: colors.textPrimary,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorSection: {
    marginBottom: spacing.md,
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.md,
  },
  errorText: {
    color: colors.error,
    fontSize: fonts.sizes.sm,
    textAlign: 'center',
  },
  successText: {
    color: colors.success,
  },
  termsSection: {
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  termsText: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
  },
  termsLink: {
    color: colors.primary,
    fontWeight: '500',
  },
});
