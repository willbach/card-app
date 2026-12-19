import { Tabs, router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { watchForOpen } from '../../src/fold/deviceReminders';
import { Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts } from '../../src/constants/theme';

const MOBILE_TAB_HEIGHT = Platform.OS === 'android' ? 70 : 60;

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  useFocusEffect(useCallback(()=>watchForOpen(()=>router.push('/preview')),[]));

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarShowLabel: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          paddingTop: 6,
          height: MOBILE_TAB_HEIGHT + (Platform.OS !== 'web' ? insets.bottom : 0),
          paddingBottom: Platform.OS !== 'web' ? insets.bottom : 6,
        },
        tabBarLabelStyle: {
          fontSize: fonts.sizes.xs,
          fontWeight: '500',
          marginTop: 2,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="grid-outline" size={size || 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="albums"
        options={{
          title: 'Albums',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="folder-outline" size={size || 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="events"
        options={{
          title: 'Events',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="calendar-outline" size={size || 22} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="settings-outline" size={size || 22} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
