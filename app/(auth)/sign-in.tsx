import {FormScrollView} from '../../src/components/KeyboardViewport';
import {sampleDrafts,draftLabel,draftError} from '../../src/fold/sampleDrafts';
import {activateWithDemoScan,holdDemoScan,readEditableScan,readDemoScan,subscribeDemoScan} from '../../src/fold/demoScan';
import {withPromotion} from '../../src/fold/promotions';
import {signInMessage} from '../../src/lib/userErrors';
import {EdgeBack} from '../../src/fold/EdgeBack';
import {activateWithAlbumChoice,albumReturnUrl,openSampleAlbums,closeSampleAlbums,type FinalStep} from '../../src/fold/tourMessage';
import Onboarding from '../../src/fold/Onboarding';
import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TextInput, Pressable, ActivityIndicator, Platform, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useSignInWithApple, useClerk, useSSO, useSignIn, useSignUp } from '@clerk/clerk-expo';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Linking from 'expo-linking';
import Svg, { Path } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { PageContainer } from '../../src/components/PageContainer';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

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
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={[
        styles.authButton,
        isPrimary ? styles.authButtonPrimary : styles.authButtonSecondary,
        disabled && styles.authButtonDisabled,
      ]}
    >

        <View style={styles.authButtonContent}>
          {icon}
          <Text style={[styles.authButtonText, isPrimary && styles.authButtonTextPrimary]}>
            {title}
          </Text>
        </View>
    </Pressable>
  );
}

export default function SignInScreen() {
  return <Onboarding account={(final,previous)=><AccountScreen final={final} previous={previous}/>}/>;
}

function AccountScreen({final,previous}:{final?:FinalStep;previous?:()=>void}) {
  const scan=React.useSyncExternalStore(subscribeDemoScan,readDemoScan,()=>undefined);
  const [albumChoice]=useState(()=>({enabled:final?.childAlbums}));
  React.useEffect(()=>()=>{closeSampleAlbums(albumChoice);holdDemoScan();},[albumChoice]);
  const create=!!final||!!scan;
  const router = useRouter();
  const clerk = useClerk();
  const {startAppleAuthenticationFlow}=useSignInWithApple();
  const { startSSOFlow } = useSSO();
  const { signIn, isLoaded: signInLoaded } = useSignIn();
  const { signUp, isLoaded: signUpLoaded } = useSignUp();

  const [mode, setMode] = useState<'login'|'register'>(create?'register':'login');
  const [usePassword,setUsePassword] = useState(false);
  const [verifying,setVerifying] = useState(false);
  const [code,setCode] = useState('');
  const [password,setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [showEmailInput, setShowEmailInput] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(()=>{
    if(!scan)return;
    setMode('register');
    setShowEmailInput(false);
    setPassword('');setCode('');setVerifying(false);setError(null);
  },[scan]);
  const openDemo=()=>{
    setMode('register');
    setShowEmailInput(false);
    setPassword('');setCode('');setVerifying(false);setUsePassword(false);setError(null);
    openSampleAlbums(albumChoice);
    router.push('/demo');
  };
  const returnWithDraft=async()=>{
    const draft=readEditableScan();
    if(isLoading||!draft)return;
    setIsLoading(true);
    try{
      await sampleDrafts.save(draft);
      holdDemoScan();
      openDemo();
    }catch{setError(draftError);}
    finally{setIsLoading(false);}
  };
  const back=()=>{
    if(isLoading)return true;
    if(showEmailInput){
      setError(null);
      setCode('');
      setPassword('');
      if(verifying)setVerifying(false);
      else if(usePassword)setUsePassword(false);
      else {
        setShowEmailInput(false);
        setMode(create?'register':'login');
      }
      return true;
    }
    if(scan){void returnWithDraft();return true;}
    if(!previous)return false;
    previous();
    return true;
  };

  const activate=useCallback((session:string,start:()=>Promise<unknown>)=>
    activateWithAlbumChoice(session,mode==='login'?undefined:albumChoice.enabled,
      ()=>withPromotion(session,final?.promo,()=>activateWithDemoScan(session,start)),final?.albums),[final,albumChoice,mode]);

  const handleAppleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const { createdSessionId, setActive } = await startAppleAuthenticationFlow();
      if (createdSessionId && setActive) {
        await activate(createdSessionId,()=>setActive({session:createdSessionId}));
      }
    } catch (err: any) {
      if (err?.code==='ERR_REQUEST_CANCELED')return;
      setError(signInMessage(err,'We couldn’t sign you in with Apple. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  }, [startAppleAuthenticationFlow,activate]);

  const handleGoogleSignIn = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      if (Platform.OS === 'web') {
        if(scan)return setError('Use email to save your scan. A Google redirect would clear the photos in this browser.');
        let redirectUrlComplete=window.location.origin;
        if(mode!=='login'&&albumChoice.enabled!==undefined){
          try{redirectUrlComplete=albumReturnUrl(window.location.origin,window.sessionStorage,albumChoice.enabled,final?.albums);}
          catch{return setError('To keep your album preference, please sign in with email.');}
        }
        await signIn?.authenticateWithRedirect({strategy:'oauth_google',redirectUrl:getRedirectUrl(),redirectUrlComplete});
        return;
      }
      const { createdSessionId, setActive } = await startSSOFlow({
        strategy: 'oauth_google',
        redirectUrl: getRedirectUrl(),
      });
      if (createdSessionId && setActive) {
        await activate(createdSessionId,()=>setActive({session:createdSessionId}));
      }
    } catch (err: any) {
      if (err?.code==='ERR_REQUEST_CANCELED')return;
      setError(signInMessage(err,'We couldn’t sign you in with Google. Please try again.'));
    } finally {
      setIsLoading(false);
    }
  }, [startSSOFlow, signIn,final,activate,scan,albumChoice,mode]);

  async function handleEmailSignIn() {
    if (!showEmailInput) { setShowEmailInput(true); return; }
    if (!signInLoaded || !signUpLoaded || isLoading) return;
    setError(null);
    setIsLoading(true);
    try {
      if (verifying) {
        const result = mode === 'login'
          ? await signIn.attemptFirstFactor({strategy:'email_code',code:code.trim()})
          : await signUp.attemptEmailAddressVerification({code:code.trim()});
        if (result.status !== 'complete' || !result.createdSessionId)
          return setError('More verification is required. Try signing in again.');
        const session=result.createdSessionId;
        await activate(session,()=>clerk.setActive({session}));
        return;
      }
      if (mode === 'register') {
        await signUp.create({emailAddress:email.trim(),password});
        await signUp.prepareEmailAddressVerification({strategy:'email_code'});
        setPassword('');
      } else if (usePassword) {
        const result = await signIn.create({identifier:email.trim(),password});
        setPassword('');
        if (result.status !== 'complete' || !result.createdSessionId)
          return setError('More verification is required. Choose email code to sign in.');
        const session=result.createdSessionId;
        await activate(session,()=>clerk.setActive({session}));
        return;
      } else {
        const attempt = await signIn.create({identifier:email.trim()});
        const factor = attempt.supportedFirstFactors?.find(f=>f.strategy==='email_code');
        if (!factor || !('emailAddressId' in factor)) return setError('Email codes are unavailable for this account.');
        await signIn.prepareFirstFactor({strategy:'email_code',emailAddressId:factor.emailAddressId});
      }
      setVerifying(true);
    } catch (e:any) {
      setError(signInMessage(e,verifying?'We couldn’t verify your code. Please try again.':
        mode==='register'?'We couldn’t create your account. Please try again.':'We couldn’t sign you in. Please try again.'));
    } finally { setIsLoading(false); }
  }

  const android=Platform.OS==='android';
  return (
    <EdgeBack style={{flex:1}} enabled={!!previous||!!scan||showEmailInput||isLoading} back={back}>
    <SafeAreaView style={styles.container}>
      {previous&&(!scan||android)&&<Pressable accessibilityRole="button" accessibilityLabel="Back" disabled={isLoading}
        onPress={back} style={{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',paddingHorizontal:16,minHeight:44}}>
        <Ionicons name="chevron-back" size={22} color={styles.footerLink.color}/>
        <Text style={[styles.footerLink,{flexShrink:1}]}>Back</Text>
      </Pressable>}
      {final&&<View accessible accessibilityRole="progressbar" accessibilityLabel="Onboarding"
        accessibilityValue={{min:1,max:final.count,now:final.count,text:`Step ${final.count} of ${final.count}`}}
        style={{flexDirection:'row',alignItems:'center',justifyContent:'center',height:44,marginTop:9,gap:7}}>
        {Array.from({length:final.count},(_,i)=>
          <View key={i} style={{width:i===final.count-1?22:7,height:7,borderRadius:10,
            backgroundColor:i===final.count-1?final.color:'#d7c4b8'}}/>)}
      </View>}
      <PageContainer>
        <FormScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.content,{flex:undefined,flexGrow:1,paddingVertical:24}]}>
          <View style={styles.innerContent}>
            {/* Logo Section */}
            <View style={styles.logoSection}>
              <Image
                source={require('../../assets/fold/app-icon.png')}
                style={styles.logoImage}
              />
              <Text style={styles.appName}>Fold &amp; Keep</Text>
              <Text style={styles.tagline}>{scan?'Create an account or sign in to save your scan':create?'Create your account or sign in':'Save cards and children’s artwork'}</Text>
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
              {Platform.OS==='ios' && <AppleAuthentication.AppleAuthenticationButton
                buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={12} style={{width:'100%',height:50}}
                onPress={()=>{if(!isLoading)void handleAppleSignIn();}}/>}
              <AuthButton
                title="Continue with Google"
                onPress={handleGoogleSignIn}
                icon={<GoogleIcon size={20} />}
                disabled={isLoading}
              />

              {showEmailInput && !verifying && (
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

              {showEmailInput && (mode==='register'||usePassword) && !verifying &&
                <TextInput style={styles.emailInput} placeholder={mode==='register'?'Create a password':'Password'} value={password}
                  secureTextEntry editable={!isLoading} textContentType={mode==='register'?'newPassword':'password'} onChangeText={setPassword}/>}
              {verifying && <>
                <Text>Enter the code sent to {email.trim()}.</Text>
                <TextInput style={styles.emailInput} placeholder="Verification code" value={code}
                  textContentType="oneTimeCode" keyboardType="number-pad" onChangeText={setCode}/>
              </>}
              <AuthButton
                title={isLoading ? 'Loading...' : verifying ? 'Verify code' : showEmailInput ? (usePassword?'Sign in':'Send code') : 'Continue with Email'}
                onPress={handleEmailSignIn}
                icon={isLoading ? <ActivityIndicator size="small" color={colors.textPrimary} /> : <Ionicons name="mail-outline" size={20} color={colors.textPrimary} />}
                disabled={isLoading || (showEmailInput && (!email.trim() || (verifying ? !code.trim() : (mode==='register'||usePassword) && !password)))}
              />
              {showEmailInput && !verifying && mode==='login' && (
                <Pressable accessibilityRole="button" disabled={isLoading} onPress={()=>{
                  setPassword('');setError(null);setUsePassword(value=>!value);
                }}>
                  <Text style={[styles.termsLink,{textAlign:'center',padding:10}]}>
                    {usePassword?'Use email code':'Use password'}
                  </Text>
                </Pressable>
              )}
              {showEmailInput && <Pressable disabled={isLoading} onPress={()=>{
                if(!verifying)setMode(mode==='login'?'register':'login');
                setCode('');setPassword('');setUsePassword(false);setVerifying(false);setError(null);
              }}><Text style={[styles.termsLink,{textAlign:'center',padding:10}]}>
                {verifying?'Change email or request a new code':mode==='login'?'Create an account':'I already have an account'}
              </Text></Pressable>}
              {Platform.OS==='web' && <View nativeID="clerk-captcha"/>}
            </View>

            {scan?<Pressable accessibilityRole="button" disabled={isLoading} onPress={returnWithDraft}>
              <Text style={[styles.footerLink,{textAlign:'center',padding:12}]}>{draftLabel}</Text>
            </Pressable>:<Pressable accessibilityRole="button" disabled={isLoading} onPress={openDemo}>
              <Text style={[styles.footerLink,{textAlign:'center',padding:12}]}>Explore the sample collection</Text>
            </Pressable>}
            <View style={styles.termsSection}>
              <Text style={styles.termsText}>
                <Text style={styles.footerLink} onPress={()=>Linking.openURL('https://card-keeper.justinetien.com/privacy')}>Privacy Policy</Text>
                {'   ·   '}
                <Text style={styles.footerLink} onPress={()=>Linking.openURL('https://card-keeper.justinetien.com/support')}>Support</Text>
              </Text>
            </View>
          </View>
        </FormScrollView>
      </PageContainer>
    </SafeAreaView>
    </EdgeBack>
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
    marginBottom: 12,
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
  footerLink: {
    color: '#B25056',
    fontWeight: '500',
  },
  termsLink: {
    color: colors.primary,
    fontWeight: '500',
  },
});
