import type {RecipientEdit} from './planner';
import type {DraftRef} from './localDrafts';
import type {Snapshot} from './draftBook';

// Only an explicit local save writes a guest draft. Never pass photos in routes.
let editable:DraftRef|undefined;
export const readEditableScan=()=>editable;
let waiting:Snapshot|undefined;
let edits:RecipientEdit[]=[];
let authorizedEdits:{session:string;items:RecipientEdit[]}|undefined;
export function takeDemoRecipients(session:string){
  if(authorizedEdits?.session!==session)return [];
  const {items}=authorizedEdits;
  authorizedEdits=undefined;
  return items;
}
let authorized:{session:string;scan:Snapshot;draftId?:string}|undefined;
const listeners=new Set<()=>void>();
export const readDemoScan=()=>waiting;
export function subscribeDemoScan(listener:()=>void){
  listeners.add(listener);
  return ()=>{listeners.delete(listener);};
}
export function holdDemoScan(scan?:Snapshot,draft?:DraftRef,items:RecipientEdit[]=[]){
  edits=scan?items:[];
  editable=scan?draft:undefined;
  waiting=scan;
  for(const listener of listeners)listener();
}

export async function activateWithDemoScan(session:string,activate:()=>Promise<unknown>){
  const scan=waiting;
  authorizedEdits=scan&&edits.length?{session,items:edits}:undefined;
  authorized=scan?{session,scan,draftId:editable?.id}:undefined;
  try{
    await activate();
    if(waiting===scan)holdDemoScan();
  }catch(error){
    if(authorizedEdits?.session===session)authorizedEdits=undefined;
    if(authorized?.session===session)authorized=undefined;
    throw error;
  }
}

export function takeDemoScan(session:string,onDraft?:(id:string)=>void){
  if(authorized?.session!==session)return;
  const {scan,draftId}=authorized;
  if(draftId)onDraft?.(draftId);
  authorized=undefined;
  return scan;
}
