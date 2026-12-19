import React from 'react';
import {WebView} from 'react-native-webview';

import {receiveTourMessage,type TourProps} from './tourMessage';

export default function TourFrame(props:TourProps) {
  const {html}=props;
  return <WebView
    source={{html}}
    style={{flex:1, backgroundColor:'#fcf6ef'}}
    originWhitelist={['*']}
    onShouldStartLoadWithRequest={({url})=>url==='about:blank'}
    allowFileAccess={false}
    javaScriptCanOpenWindowsAutomatically={false}
    incognito
    onMessage={({nativeEvent})=>receiveTourMessage(nativeEvent.data,props)}
  />;
}
