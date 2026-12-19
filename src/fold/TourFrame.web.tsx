import React,{useEffect,useRef} from 'react';

export default function TourFrame({html,done,shown}:{html:string;shown:()=>void;done:(create:boolean)=>void}) {
  const ref=useRef<HTMLIFrameElement>(null);
  useEffect(()=>{
    function receive(event:MessageEvent){
      if(event.source!==ref.current?.contentWindow)return;
      if(event.data==='foldkeep:shown')shown();
      else if(event.data==='foldkeep:account'||event.data==='foldkeep:login')done(event.data==='foldkeep:account');
    }
    window.addEventListener('message',receive);
    return ()=>window.removeEventListener('message',receive);
  },[done,shown]);
  return <iframe ref={ref} title="Welcome to Fold & Keep" sandbox="allow-scripts"
    style={{border:0,width:'100%',height:'100%',flex:1}} srcDoc={html}/>;
}
