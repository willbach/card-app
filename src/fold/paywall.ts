import {Linking} from 'react-native';
import {promotion,store} from './promotions';
import {compareTours} from '../lib/tourTracking';

export const sandboxTour=compareTours&&process.env.EXPO_PUBLIC_SANDBOX_PURCHASES==='1';
const previewOnly=compareTours&&!sandboxTour;
const unavailable='We couldn’t load this plan. Please try again.';
export async function paywall(message:string){
  const {id,action,code,price}=JSON.parse(message);
  const reply=(data:object)=>({id,...data});
  try{
    if(action==='privacy'||action==='terms'){
      await Linking.openURL(action==='privacy'?'https://card-keeper.justinetien.com/privacy':
        'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/');
      return reply({});
    }
    if(action==='restore'){
      if(!store||previewOnly)return reply({error:'Restore is unavailable in this preview.'});
      return await store.restore()?reply({done:true}):reply({error:'No active subscription was found.'});
    }
    if(action!=='load'&&action!=='apply'&&action!=='buy')return reply({error:unavailable});
    const offer=code?await promotion(code):'annual';
    if(offer==='limited')return reply({error:'Too many attempts. Please wait a minute and try again.'});
    if(offer==='restricted'||offer==='invalid'||(offer==='free'&&!compareTours))
      return reply({error:'This code isn’t available. Check the code and try again.'});
    // A free grant is recorded only by the API after authentication.
    if(offer==='free')return reply({offer,done:action==='buy'});
    const discount=offer==='annual_promo';
    if(previewOnly)return reply({offer,price:discount?'$4.99':'$19.99',done:action==='buy'});
    if(!store)return reply({error:unavailable});
    if(action!=='buy'){
      const localized=await store.price(discount);
      return localized?reply({offer,price:localized}):reply({error:unavailable});
    }
    const result=await store.buy(discount,price);
    if(result==='active')return reply({done:true});
    if(result==='cancelled')return reply({});
    if(result==='pending')return reply({error:'Approval is pending. Restore purchases after approval.'});
    return reply({error:unavailable});
  }catch{return reply({error:'We couldn’t connect. Check your connection and try again.'});}
}
