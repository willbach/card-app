import React from 'react';
import {Redirect} from 'expo-router';

export default function AlbumsLink() {
  return <Redirect href={{pathname:'/collection',params:{section:'albums'}}}/>;
}
