import React, {useEffect, useState} from 'react';
import {Pressable,Text} from 'react-native';
import {Image, type ImageProps} from 'expo-image';
import {fromByteArray} from 'base64-js';
import {API_BASE_URL, getValidToken} from '../lib/api';

// Never forward a Clerk token to a URL supplied by a card.
export function PrivateImage({path,...props}:Omit<ImageProps,'source'> & {path:string}) {
  const [image,setImage]=useState<{path:string;uri:string}>();
  const [failed,setFailed]=useState<string>();
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    setFailed(undefined);
    setImage(undefined);
    const controller=new AbortController();
    async function load(){
      const url=new URL(path,API_BASE_URL || window.location.origin);
      if(url.origin!==new URL(API_BASE_URL || window.location.origin).origin ||
        !url.pathname.startsWith('/api/uploads/images/')) return;
      const token=await getValidToken();
      if(!token)throw new Error();
      const response=await fetch(url.href,{signal:controller.signal,headers:{Authorization:'Bearer '+token}});
      if(!response.ok)throw new Error();
      const data=fromByteArray(new Uint8Array(await response.arrayBuffer()));
      if(!controller.signal.aborted)setImage({path,uri:'data:'+response.headers.get('content-type')+';base64,'+data});
    }
    void load().catch(()=>{if(!controller.signal.aborted)setFailed(path);});
    return ()=>controller.abort();
  },[path,attempt]);
  if(failed===path)return <Pressable accessibilityRole="button" accessibilityLabel="Photo unavailable. Try again"
    onPress={()=>retry(n=>n+1)} style={[props.style,{justifyContent:'center',alignItems:'center'}]}>
    <Text style={{color:'#903e48',textAlign:'center'}}>Retry photo</Text>
  </Pressable>;
  return <Image {...props} onError={()=>setFailed(path)} cachePolicy="none" source={image?.path===path?image.uri:null}/>;
}
