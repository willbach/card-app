import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { useAuth, useUser } from '@clerk/clerk-expo';
import { setAuthToken, setAuthTokenGetter, setOnUnauthorized } from '../lib/api';

interface AuthContextType {
  isLoaded: boolean;
  isSignedIn: boolean;
  userId: string | null;
  user: {
    id: string;
    email: string | null;
    firstName: string | null;
    lastName: string | null;
    imageUrl: string | null;
  } | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { isLoaded, isSignedIn, userId, signOut, getToken } = useAuth();
  const { user } = useUser();
  const [tokenSet, setTokenSet] = useState(false);

  // Use a ref for the signOut function so the 401 handler always has the latest
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;

  // Register 401 handler
  const refreshingRef = useRef(false);
  useEffect(() => {
    setOnUnauthorized(async () => {
      if (refreshingRef.current) return;
      refreshingRef.current = true;
      try {
        const freshToken = await getToken({ skipCache: true });
        if (freshToken) {
          setAuthToken(freshToken);
          refreshingRef.current = false;
          return;
        }
      } catch {
        // Token refresh failed
      }
      console.warn('[Auth] 401 -- session expired, signing out');
      setAuthToken(null);
      setAuthTokenGetter(null);
      signOutRef.current();
      refreshingRef.current = false;
    });
    return () => setOnUnauthorized(null);
  }, [getToken]);

  // Keep the API client's auth token in sync with Clerk
  useEffect(() => {
    const syncToken = async () => {
      if (isSignedIn) {
        try {
          const token = await getToken();
          setAuthToken(token);
          setAuthTokenGetter(async () => {
            try {
              return await getToken();
            } catch {
              return null;
            }
          });
          setTokenSet(true);
        } catch (e) {
          console.error('Failed to get token:', e);
          setAuthToken(null);
          setAuthTokenGetter(null);
          setTokenSet(true);
        }
      } else {
        setAuthToken(null);
        setAuthTokenGetter(null);
        setTokenSet(true);
      }
    };

    if (isLoaded) {
      syncToken();
    }
  }, [isLoaded, isSignedIn, getToken]);

  const handleSignOut = async () => {
    if(userId){
      try{await (await import('../fold/reminderApi')).unregister(userId);}
      catch{ /* A network outage must never prevent signing out. */ }
    }
    setAuthToken(null);
    setAuthTokenGetter(null);
    await signOut();
  };

  const value: AuthContextType = {
    isLoaded: isLoaded && tokenSet,
    isSignedIn: isSignedIn ?? false,
    userId: userId ?? null,
    user: user ? {
      id: user.id,
      email: user.primaryEmailAddress?.emailAddress ?? null,
      firstName: user.firstName,
      lastName: user.lastName,
      imageUrl: user.imageUrl,
    } : null,
    signOut: handleSignOut,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuthContext() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuthContext must be used within an AuthProvider');
  }
  return context;
}
