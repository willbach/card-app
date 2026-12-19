import React from 'react';
import {Redirect} from 'expo-router';

export default function SettingsLink() {
  return <Redirect href={{pathname:'/collection',params:{section:'settings'}}}/>;
}
