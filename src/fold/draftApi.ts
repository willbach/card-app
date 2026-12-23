import {ApiError} from '../lib/userErrors';
import {scopedFetch} from '../lib/api';
import {configured} from './reminderApi';
import type {Transport} from './draftBook';

const base=process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/,'');
export function draftTransport(scope:string):Transport|undefined{
  if(!configured||scope==='preview')return;
  return async <T>(path:string,method='GET',body?:object):Promise<T>=>{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),45000);
    try{
      const binary=body instanceof Uint8Array;
      const response=await scopedFetch(scope,base+'/api/drafts'+path,{
        method,signal:controller.signal,
        headers:body?{'Content-Type':binary?'image/jpeg':'application/json'}:undefined,
        body:binary?body.buffer as ArrayBuffer:body?JSON.stringify(body):undefined
      });
      if(!response.ok)throw new ApiError(response.status);
      return path.includes('/images/')&&method==='GET'?await response.arrayBuffer() as T:await response.json();
    }finally{clearTimeout(timer);}
  };
}
