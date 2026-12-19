export type FinalStep={count:number;color:string;profiles?:string[]};
export type TourProps={html:string;hidden?:boolean;onRootBack?:()=>void;shown:()=>void;done:(final?:FinalStep)=>void};

export function newProfiles(names:string[],existing:string[]){
  const key=(name:string)=>name.trim().replace(/\s+/g,' ').normalize('NFC').toLowerCase();
  const used=new Set(['my albums','all albums',...existing.map(key)]);
  const result:string[]=[];
  for(const raw of names){
    if(typeof raw!=='string')continue;
    const name=raw.trim().replace(/\s+/g,' ');
    if(!name||name.length>36||used.has(key(name)))continue;
    used.add(key(name));
    result.push(name);
  }
  return result;
}

export function receiveTourMessage(data:string,{shown,done}:TourProps){
  if(data==='shown')return shown();
  if(data==='login')return done();
  const match=/^account:([1-9][0-9]?):(#[0-9a-f]{6})(?::([\s\S]*))?$/i.exec(data);
  if(!match)return;
  const step:FinalStep={count:Number(match[1]),color:match[2]};
  if(match[3]){
    let names:unknown;
    try{names=JSON.parse(match[3]);}catch{return;}
    if(!Array.isArray(names))return;
    step.profiles=newProfiles(names,[]);
  }
  done(step);
}

// Keep names out of analytics, route parameters and persistent storage. Only the
// session created by this sign-in may import them into its loaded catalog.
let pending:{session:string;names:string[]}|undefined;
export async function activateWithProfiles(session:string,names:string[]|undefined,activate:()=>Promise<unknown>){
  pending=names?.length?{session,names}:undefined;
  try{await activate();}
  catch(error){
    if(pending?.session===session)pending=undefined;
    throw error;
  }
}
export function takeProfiles(session:string,existing:string[]){
  const draft=pending;
  pending=undefined;
  return draft?.session===session?newProfiles(draft.names,existing):[];
}

// A browser Google redirect replaces the JS context. Only an opaque reference
// goes in the return URL. Clear the tab's temporary copy on the matching return.
const redirectKey='foldkeep.profileSetup';
export function profileReturnUrl(origin:string,storage:Storage,names?:string[]){
  storage.removeItem(redirectKey);
  if(!names?.length)return origin;
  const ref=crypto.randomUUID();
  storage.setItem(redirectKey,JSON.stringify({ref,names,expires:Date.now()+15*60*1000}));
  return origin+'/?profileSetup='+ref;
}

export function resumeProfiles(session:string,ref:string,storage:Storage){
  const raw=storage.getItem(redirectKey);
  if(!raw)return;
  storage.removeItem(redirectKey);
  try{
    const draft=JSON.parse(raw);
    if(ref&&draft?.ref===ref&&draft.expires>Date.now()&&Array.isArray(draft.names))
      pending={session,names:newProfiles(draft.names,[])};
  }catch{ /* Ignore incomplete browser state. */ }
}
