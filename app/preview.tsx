import React from 'react';
import {Redirect} from 'expo-router';
import FoldKeep from '../src/fold/FoldKeep';

export default function Preview() {
  if (__DEV__ && !process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY) return <FoldKeep/>;
  return <Redirect href="/collection"/>;
}
