import {EdgeBack} from './EdgeBack';
import React from 'react';
import {WebView} from 'react-native-webview';

import {receiveTourMessage,type TourProps} from './tourMessage';

export default function TourFrame(props:TourProps) {
  const {html}=props;
  const ref=React.useRef<WebView>(null);
  const [nested,setNested]=React.useState(false);
  const previous=()=>{
    if(nested)ref.current?.injectJavaScript('window.foldKeepBack?.();true;');
    else props.onRootBack?.();
  };
  return <EdgeBack style={{flex:1}} enabled={!props.hidden&&(nested||!!props.onRootBack)} back={previous}>
    <WebView ref={ref}
      source={{html}}
      style={{flex:1, backgroundColor:'#fcf6ef'}}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({url})=>url==='about:blank'}
      allowFileAccess={false}
      javaScriptCanOpenWindowsAutomatically={false}
      incognito
      onMessage={({nativeEvent:{data}})=>{
        if(data==='root'||data==='nested')setNested(data==='nested');
        else if(!props.hidden)receiveTourMessage(data,props);
      }}
    />
  </EdgeBack>;
}
