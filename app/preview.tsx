import React from 'react';
import { Redirect } from 'expo-router';
import { useAuthContext } from '../src/context/AuthContext';
import FoldKeep from '../src/fold/FoldKeep';

function SignedInPreview() {
  const { isLoaded, isSignedIn, userId } = useAuthContext();
  if (!isLoaded) return null;
  return isSignedIn && userId ? <FoldKeep signedIn scope={userId} /> : <Redirect href="/" />;
}

export default function Preview() {
  if (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) return <SignedInPreview />;
  return __DEV__ ? <FoldKeep /> : <Redirect href="/" />;
}
