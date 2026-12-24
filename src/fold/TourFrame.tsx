import {paywall,sandboxTour} from './paywall';
import {compareTours} from '../lib/tourTracking';
import {Platform} from 'react-native';
import {EdgeBack} from './EdgeBack';
import React from 'react';
import {WebView} from 'react-native-webview';

import {receiveTourMessage,type TourProps} from './tourMessage';

// The WebView can focus an input before the IME has resized the page.
// Reveal it in its own scroll container without restarting the walkthrough.
const keyboardScript=`
  (() => {
    let frame;
    const reveal = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const field = document.activeElement;
        if (field?.matches('input, textarea')) field.scrollIntoView({block:'center', inline:'nearest'});
      });
    };
    document.addEventListener('focusin', reveal);
    window.addEventListener('resize', reveal);
    window.visualViewport?.addEventListener('resize', reveal);
  })(); true;`;

export default function TourFrame(props:TourProps) {
  const source=React.useMemo(()=>({html:props.html.replace('__STORE_MODE__',
    sandboxTour?'sandbox':compareTours?'preview':Platform.OS==='ios'?'live':'off')}),[props.html]);
  const ref=React.useRef<WebView>(null);
  const [nested,setNested]=React.useState(false);
  const previous=()=>{
    if(nested)ref.current?.injectJavaScript('window.foldKeepBack?.();true;');
    else props.onRootBack?.();
  };
  return <EdgeBack style={{flex:1}} enabled={!props.hidden&&(nested||!!props.onRootBack)} back={previous}>
    <WebView ref={ref}
      source={source}
      injectedJavaScript={keyboardScript}
      automaticallyAdjustContentInsets={false}
      style={{flex:1, backgroundColor:'#fcf6ef'}}
      originWhitelist={['*']}
      onShouldStartLoadWithRequest={({url})=>url==='about:blank'}
      allowFileAccess={false}
      javaScriptCanOpenWindowsAutomatically={false}
      incognito
      onMessage={({nativeEvent:{data}})=>{
        if(data==='root'||data==='nested')setNested(data==='nested');
        else if(!props.hidden&&data.startsWith('store:')){
          void paywall(data.slice(6)).then(result=>{
            ref.current?.injectJavaScript('window.foldStoreReply('+JSON.stringify(result)+');true;');
          }).catch(()=>{});
        }else if(!props.hidden)receiveTourMessage(data,props);
      }}
    />
  </EdgeBack>;
}
