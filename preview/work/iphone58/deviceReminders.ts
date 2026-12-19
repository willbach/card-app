export type Response={id:string; stamp:string; at:number; action:'mark'|'later'|'view'};
export const supported=false;
export const permission=async(_request?:boolean)=>false;
export const listen=(_f:(response:Response)=>void)=>()=>{};
export const token=async(_token?:string)=>'';
export const onTokenChange=(_f:(token:string)=>void)=>()=>{};
