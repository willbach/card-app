import {Platform} from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';


export const supported=Constants.appOwnership!=='expo';
const channel='foldkeepreminders';
const category='foldkeepcard';
const thanksCategory='foldkeepthanks';
const write='foldkeepwrite';
const mark='foldkeepsent';
const later='foldkeeplater';
export type Response={kind?:'thanks';id:string; stamp:string; at:number; action:'mark'|'later'|'view'};

Notifications.setNotificationHandler({
  handleNotification:async()=>({shouldPlaySound:true,shouldSetBadge:false,shouldShowBanner:true,shouldShowList:true})
});

async function configure(){
  if(Platform.OS==='android')await Notifications.setNotificationChannelAsync(channel,{
    name:'Card reminders', importance:Notifications.AndroidImportance.HIGH,
    lockscreenVisibility:Notifications.AndroidNotificationVisibility.PRIVATE,
  });
  const options={opensAppToForeground:true,isAuthenticationRequired:true};
  await Notifications.setNotificationCategoryAsync(thanksCategory,[
    {identifier:write,buttonTitle:'Write a thank-you',options},
    {identifier:later,buttonTitle:'Remind me later',options},
    {identifier:mark,buttonTitle:'Mark as sent',options},
  ]);
  await Notifications.setNotificationCategoryAsync(category,[
    {identifier:mark,buttonTitle:'Mark sent',options},
    {identifier:later,buttonTitle:'Remind me later',options},
  ]);
}
export async function permission(request=false) {
  if(request)await configure();
  const status=request?await Notifications.requestPermissionsAsync():await Notifications.getPermissionsAsync();
  return status.granted||status.ios?.status===Notifications.IosAuthorizationStatus.PROVISIONAL;
}
export function listen(handler:(item:Response)=>void) {
  let last='';
  const receive=(response:Notifications.NotificationResponse|null)=>{
    if(!response)return;
    const {identifier,content}=response.notification.request;
    if(identifier===last)return;
    const {id,stamp,at,kind}=content.data;
    if(typeof id!=='string'||typeof stamp!=='string'||typeof at!=='number')return;
    last=identifier;
    handler({id,stamp,at,...(kind==='thanks'?{kind}:{}),action:response.actionIdentifier===mark?'mark':response.actionIdentifier===later?'later':'view'});
    Notifications.clearLastNotificationResponse();
  };
  const sub=Notifications.addNotificationResponseReceivedListener(receive);
  receive(Notifications.getLastNotificationResponse());
  return ()=>sub.remove();
}

export async function token(devicePushToken?:Notifications.DevicePushToken){
  const projectId=Constants.easConfig?.projectId??Constants.expoConfig?.extra?.eas?.projectId;
  if(!projectId)throw new Error('Missing EAS project ID');
  await configure();
  return (await Notifications.getExpoPushTokenAsync({projectId,devicePushToken})).data;
}
export function onTokenChange(refresh:(token:Notifications.DevicePushToken)=>void){
  const sub=Notifications.addPushTokenListener(refresh);
  return ()=>sub.remove();
}
export function watchForOpen(open:()=>void){
  const receive=(response:Notifications.NotificationResponse|null)=>{
    if(response?.notification.request.content.data?.id&&response.notification.request.content.data.stamp)open();
  };
  const sub=Notifications.addNotificationResponseReceivedListener(receive);
  receive(Notifications.getLastNotificationResponse());
  return ()=>sub.remove();
}
