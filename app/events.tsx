import React from 'react';
import {Redirect} from 'expo-router';

export default function EventsLink() {
  return <Redirect href={{pathname:'/collection',params:{section:'sending'}}}/>;
}
