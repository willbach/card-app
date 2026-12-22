import type {Snapshot} from './draftBook';

// Photos never enter router params, storage, or a request before authentication.
let waiting:Snapshot|undefined;
let authorized:{session:string;scan:Snapshot}|undefined;
const listeners=new Set<()=>void>();
export const readDemoScan=()=>waiting;
export function subscribeDemoScan(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}
export function holdDemoScan(scan?:Snapshot){
  waiting=scan;
  for(const listener of listeners)listener();
}

export async function activateWithDemoScan(session:string,activate:()=>Promise<unknown>){
  const scan=waiting;
  authorized=scan?{session,scan}:undefined;
  try{
    await activate();
    if(waiting===scan)holdDemoScan();
  }catch(error){
    if(authorized?.session===session)authorized=undefined;
    throw error;
  }
}

export function takeDemoScan(session:string){
  if(authorized?.session!==session)return;
  const {scan}=authorized;
  authorized=undefined;
  return scan;
}
