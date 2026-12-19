import {getValidToken} from '../lib/api';
import {Platform} from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {Plan} from './planner';

const base=process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/,'');
export const configured=!!process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY&&
  (base?.startsWith('https://')||Platform.OS==='web'&&base==='');
type RemotePlan=Plan&{zone:string;version:number};
export class Conflict extends Error{}
async function request<T>(scope:string,method:string,body?:object,path=''):Promise<T>{
  if(!configured||scope==='preview')throw new Error('Reminders are not configured');
  const token=await getValidToken();
  // A queued sync must never be written to a different account after sign-out.
  if(!token||JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))).sub!==scope)
    throw new Error('Sign in again');
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const response=await fetch(base+'/api/reminders'+path,{
      method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
      signal:controller.signal,body:body?JSON.stringify(body):undefined
    });
    if(response.status===409)throw new Conflict();
    if(!response.ok)throw new Error('Reminder sync unavailable');
    return response.status===204?undefined as T:await response.json();
  }finally{clearTimeout(timeout);}
}
export const readPlan=(scope:string)=>request<RemotePlan|null>(scope,'GET');
export const writePlan=(scope:string,snapshot:string,version:number,zone:string)=>
  request<{version:number}>(scope,'PUT',{...JSON.parse(snapshot),version,zone});

const tokenKey=(scope:string)=>'fk.push.'+scope;
export async function unregister(scope:string){
  if(!configured||Platform.OS==='web')return;
  const token=await SecureStore.getItemAsync(tokenKey(scope));
  if(!token)return;
  await request(scope,'DELETE',{token},'/token');
  await SecureStore.deleteItemAsync(tokenKey(scope));
}
export async function register(scope:string,token:string){
  const previous=await SecureStore.getItemAsync(tokenKey(scope));
  if(previous&&previous!==token)await unregister(scope);
  await SecureStore.setItemAsync(tokenKey(scope),token,{keychainAccessible:SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY});
  await request(scope,'PUT',{token},'/token');
}
