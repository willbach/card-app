import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {API_BASE_URL} from './api';
import {experiment} from './onboardingExperiment';

export const compareTours=process.env.EXPO_PUBLIC_COMPARE_TOURS==='1';
export const tracking=experiment(AsyncStorage,randomUUID,async(event,id,token)=>{
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),6000);
  try{
    const response=await fetch(API_BASE_URL+'/api/onboarding/v1/'+event,{
      method:'POST',signal:controller.signal,body:JSON.stringify({id}),
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})}
    });
    if(response.status!==204)throw Error('Onboarding event pending');
  }finally{clearTimeout(timer);}
},compareTours);
