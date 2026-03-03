import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { TokenCache } from '@clerk/clerk-expo';

const createTokenCache = (): TokenCache => {
  return {
    getToken: async (key: string) => {
      try {
        if (Platform.OS === 'web') {
          const webToken = localStorage.getItem(key);
          return webToken;
        }
        const nativeToken = await SecureStore.getItemAsync(key);
        return nativeToken;
      } catch (error) {
        console.error('[TokenCache] Error getting token from cache:', error);
        return null;
      }
    },
    saveToken: async (key: string, token: string) => {
      try {
        if (Platform.OS === 'web') {
          localStorage.setItem(key, token);
          return;
        }
        await SecureStore.setItemAsync(key, token);
      } catch (error) {
        console.error('[TokenCache] Error saving token to cache:', error);
      }
    },
    clearToken: async (key: string) => {
      try {
        if (Platform.OS === 'web') {
          localStorage.removeItem(key);
          return;
        }
        await SecureStore.deleteItemAsync(key);
      } catch (error) {
        console.error('[TokenCache] Error clearing token from cache:', error);
      }
    },
  };
};

export const tokenCache = createTokenCache();
