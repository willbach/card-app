import React from 'react';
import {useLocalSearchParams} from 'expo-router';
import FoldKeep from '../src/fold/FoldKeep';

export default function SampleCollection(){
  const {section}=useLocalSearchParams();
  const tab=section==='albums'||section==='cards'||section==='people'?section:'home';
  return <FoldKeep sample={tab}/>;
}
