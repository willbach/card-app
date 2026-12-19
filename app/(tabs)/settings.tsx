import {deleteAccount} from '../../src/lib/api';
import React from 'react';
import { router } from 'expo-router';
import { View, Text, StyleSheet, Pressable, Alert, Platform, Linking, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthContext } from '../../src/context/AuthContext';
import { PageContainer } from '../../src/components/PageContainer';
import { colors, spacing, borderRadius, fonts } from '../../src/constants/theme';

export default function SettingsScreen() {
  let user = null;
  let signOut = async () => {};

  try {
    const auth = useAuthContext();
    user = auth.user;
    signOut = auth.signOut;
  } catch {
    // AuthProvider not available
  }

  const [deleting,setDeleting]=React.useState(false);
  const [error,setError]=React.useState('');
  function confirmDeletion(){
    const message='Permanently delete your account, cards, scans, photos and reminders? This cannot be undone.';
    async function remove(){
      setDeleting(true);
      try { await deleteAccount(); await signOut(); router.replace('/'); }
      catch { setError('Could not confirm deletion. Please retry or contact support.'); }
      finally { setDeleting(false); }
    }
    if(Platform.OS==='web'){
      if(window.confirm(message))void remove();
    }else Alert.alert('Delete account',message,[{text:'Cancel',style:'cancel'},{text:'Delete account',style:'destructive',onPress:remove}]);
  }

  const handleSignOut = () => {
    if (Platform.OS === 'web') {
      signOut();
      return;
    }
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Sign Out', style: 'destructive', onPress: signOut },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <PageContainer><ScrollView>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Settings</Text>
        </View>

        {/* User Info */}
        {user && (
          <View style={styles.userCard}>
            <View style={styles.avatar}>
              <Ionicons name="person" size={28} color={colors.primary} />
            </View>
            <View style={styles.userInfo}>
              {(user.firstName || user.lastName) && (
                <Text style={styles.userName}>
                  {[user.firstName, user.lastName].filter(Boolean).join(' ')}
                </Text>
              )}
              {user.email && (
                <Text style={styles.userEmail}>{user.email}</Text>
              )}
            </View>
          </View>
        )}

        {/* Settings Items */}
        <View style={styles.section}>
          <Pressable style={styles.settingItem} onPress={() => router.push('/preview')}>
            <Ionicons name="flower-outline" size={22} color={colors.primary} />
            <Text style={styles.settingText}>Fold &amp; Keep · Scans and drafts</Text>
          </Pressable>
          {(['privacy','support'] as const).map(page=>
            <Pressable key={page} style={styles.settingItem} onPress={()=>Linking.openURL('https://card-keeper.justinetien.com/'+page)}>
              <Ionicons name="information-circle-outline" size={22} color={colors.primary}/>
              <Text style={styles.settingText}>{page==='privacy'?'Privacy Policy':'Support'}</Text>
            </Pressable>)}
          <Pressable style={styles.settingItem} disabled={deleting} onPress={confirmDeletion}>
            <Ionicons name="trash-outline" size={22} color={colors.error}/>
            <Text style={[styles.settingText,{color:colors.error}]}>{deleting?'Deleting…':'Delete account'}</Text>
          </Pressable>
          {!!error && <Text style={{color:colors.error}}>{error}</Text>}
          <Pressable style={styles.settingItem} onPress={handleSignOut}>
            <Ionicons name="log-out-outline" size={22} color={colors.error} />
            <Text style={[styles.settingText, { color: colors.error }]}>Sign Out</Text>
          </Pressable>
        </View>

        {/* App Info */}
        <View style={styles.appInfo}>
          <Text style={styles.appInfoText}>Fold &amp; Keep v1.0.0</Text>
        </View>
      </ScrollView></PageContainer>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  headerTitle: {
    fontSize: fonts.sizes.xl,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    marginHorizontal: spacing.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  userInfo: {
    flex: 1,
  },
  userName: {
    fontSize: fonts.sizes.lg,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  userEmail: {
    fontSize: fonts.sizes.sm,
    color: colors.textSecondary,
    marginTop: 2,
  },
  section: {
    marginHorizontal: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  settingItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  settingText: {
    fontSize: fonts.sizes.md,
    fontWeight: '500',
    color: colors.textPrimary,
  },
  appInfo: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
  },
  appInfoText: {
    fontSize: fonts.sizes.xs,
    color: colors.textSecondary,
  },
});
