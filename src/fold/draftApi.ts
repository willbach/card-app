import {ApiError} from '../lib/userErrors';
import {getValidToken} from '../lib/api';
import {configured} from './reminderApi';
import type {Transport} from './draftBook';

const base=process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/,'');
export function draftTransport(scope:string):Transport|undefined{
  if(!configured||scope==='preview')return;
  return async <T>(path:string,method='GET',body?:object):Promise<T>=>{
    const token=await getValidToken();
    if(!token||JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub!==scope)
      throw new ApiError(401);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),45000);
    try{
      const binary=body instanceof Uint8Array;
      const response=await fetch(base+'/api/drafts'+path,{
        method,signal:controller.signal,headers:{Authorization:'Bearer '+token,
          ...(body?{'Content-Type':binary?'image/jpeg':'application/json'}:{})},
        body:binary?body.buffer as ArrayBuffer:body?JSON.stringify(body):undefined
      });
      if(!response.ok)throw new ApiError(response.status);
      return path.includes('/images/')&&method==='GET'?await response.arrayBuffer() as T:await response.json();
    }finally{clearTimeout(timer);}
  };
}
