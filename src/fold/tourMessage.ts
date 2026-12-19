export type FinalStep={count:number;color:string};
export type TourProps={html:string;hidden?:boolean;onRootBack?:()=>void;shown:()=>void;done:(final?:FinalStep)=>void};

export function receiveTourMessage(data:string,{shown,done}:TourProps){
  if(data==='shown')return shown();
  if(data==='login')return done();
  const match=/^account:([1-9][0-9]?):(#[0-9a-f]{6})$/i.exec(data);
  if(match)done({count:Number(match[1]),color:match[2]});
}
