import {compareTours} from '../lib/tourTracking';
import {requireOptionalNativeModule} from 'expo-modules-core';
import * as SecureStore from 'expo-secure-store';
import {API_BASE_URL} from '../lib/api';

type Store={
  price:(discount:boolean)=>Promise<string>;
  buy:(discount:boolean,displayed:string)=>Promise<string>;
  restore:()=>Promise<string>;
  membership:()=>Promise<string>;
};
export const store=requireOptionalNativeModule<Store>('FoldStore');

export async function promotion(code:string,token?:string){
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),10000);
  try{
    const response=await fetch(API_BASE_URL+'/api/promotions/'+(token?'redeem':'check'),{
      method:'POST',signal:controller.signal,body:JSON.stringify({code,preview:compareTours}),
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
    });
    if(response.status===403)return 'restricted';
    if(response.status===429)return 'limited';
    if(response.status===400||response.status===404)return 'invalid';
    if(!response.ok)throw Error('Promotion unavailable');
    const {offer}=await response.json();
    if(offer==='free'||offer==='annual_promo')return offer;
    throw Error('Unknown offer');
  }finally{clearTimeout(timer);}
}

// Keep a retry tied to the exact Clerk session that finished onboarding.
const key=(session:string)=>'foldkeep.promo.'+session;
export async function withPromotion(session:string,code:string|undefined,activate:()=>Promise<unknown>){
  if(code)await SecureStore.setItemAsync(key(session),code);
  try{await activate();}
  catch(error){
    if(code)await SecureStore.deleteItemAsync(key(session));
    throw error;
  }
}
export async function redeemPending(session:string,getToken:()=>Promise<string|null>){
  const code=await SecureStore.getItemAsync(key(session));
  if(!code)return;
  const token=await getToken();
  if(!token || JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sid!==session)
    throw Error('Session changed');
  const offer=await promotion(code,token);
  if(offer==='limited')throw Error('Try again later');
  await SecureStore.deleteItemAsync(key(session));
  return offer;
}
