import {useAuth} from '@clerk/clerk-expo';
import React from 'react';
import {useLocalSearchParams} from 'expo-router';
import {useAuthContext} from '../src/context/AuthContext';
import {useAdmin} from '../src/context/useAdmin';
import {AdminTools} from '../src/fold/AdminTools';
import FoldKeep from '../src/fold/FoldKeep';

export default function CollectionScreen() {
  const {sessionId}=useAuth();
  const {userId} = useAuthContext();
  const admin = useAdmin(userId);
  const {section} = useLocalSearchParams();
  const start = section === 'settings' || section === 'albums' || section === 'sending' ? section : 'home';
  return userId ? <AdminTools.Provider value={admin}>
    <FoldKeep key={start} scope={userId} session={sessionId??undefined} start={start}/>
  </AdminTools.Provider> : null;
}
