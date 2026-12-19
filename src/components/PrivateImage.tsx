import React, {useEffect, useState} from 'react';
import {Image, type ImageProps} from 'expo-image';
import {fromByteArray} from 'base64-js';
import {API_BASE_URL, getValidToken} from '../lib/api';

// Never forward a Clerk token to a URL supplied by a card.
export function PrivateImage({path,...props}:Omit<ImageProps,'source'> & {path:string}) {
  const [image,setImage]=useState<{path:string;uri:string}>();
  useEffect(()=>{
    const controller=new AbortController();
    async function load(){
      const url=new URL(path,API_BASE_URL || window.location.origin);
      if(url.origin!==new URL(API_BASE_URL || window.location.origin).origin ||
        !url.pathname.startsWith('/api/uploads/images/')) return;
      const token=await getValidToken();
      if(!token)return;
      const response=await fetch(url.href,{signal:controller.signal,headers:{Authorization:'Bearer '+token}});
      if(!response.ok)return;
      const data=fromByteArray(new Uint8Array(await response.arrayBuffer()));
      if(!controller.signal.aborted)setImage({path,uri:'data:'+response.headers.get('content-type')+';base64,'+data});
    }
    void load().catch(()=>{});
    return ()=>controller.abort();
  },[path]);
  return <Image {...props} cachePolicy="none" source={image?.path===path?image.uri:null}/>;
}
