import React from 'react';
import {WebView} from 'react-native-webview';

export default function TourFrame({html,done,shown}:{html:string;shown:()=>void;done:(create:boolean)=>void}) {
  return <WebView
    source={{html}}
    style={{flex:1, backgroundColor:'#fcf6ef'}}
    originWhitelist={['*']}
    onShouldStartLoadWithRequest={({url})=>url==='about:blank'}
    allowFileAccess={false}
    javaScriptCanOpenWindowsAutomatically={false}
    incognito
    onMessage={({nativeEvent})=>{if(nativeEvent.data==='shown')shown();else if(nativeEvent.data==='account'||nativeEvent.data==='login')done(nativeEvent.data==='account');}}
  />;
}
