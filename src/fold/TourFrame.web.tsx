import React,{useEffect,useRef} from 'react';

import {receiveTourMessage,type TourProps} from './tourMessage';

export default function TourFrame(props:TourProps) {
  const {html}=props;
  const ref=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    function receive(event:MessageEvent){
      if(props.hidden||event.source!==ref.current?.contentWindow)return;
      if(typeof event.data==='string' && event.data.startsWith('foldkeep:'))
        receiveTourMessage(event.data.slice('foldkeep:'.length),props);
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[props]);
  return <iframe ref={ref} title="Welcome to Fold & Keep" sandbox="allow-scripts"
    style={{border:0,width:'100%',height:'100%',flex:1}} srcDoc={html}/>;
}
