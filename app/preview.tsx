import React from 'react';
import { Redirect } from 'expo-router';
import { useAuthContext } from '../src/context/AuthContext';
import {useAdmin} from '../src/context/useAdmin';
import {AdminTools} from '../src/fold/AdminTools';
import FoldKeep from '../src/fold/FoldKeep';

function SignedInPreview() {
  const { isLoaded, isSignedIn, userId } = useAuthContext();
  const admin=useAdmin(isLoaded&&isSignedIn?userId:null);
  if (!isLoaded) return null;
  return isSignedIn && userId ? <AdminTools.Provider value={admin}><FoldKeep signedIn scope={userId} /></AdminTools.Provider> : <Redirect href="/" />;
}

export default function Preview() {
  if (process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) return <SignedInPreview />;
  return __DEV__ ? <FoldKeep /> : <Redirect href="/" />;
}
