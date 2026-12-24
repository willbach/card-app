export type FinalStep={count:number;color:string;promo?:string;childAlbums?:boolean;albums?:string[]};
export type TourProps={html:string;openSample:(kind?:'artwork'|'card')=>void;hidden?:boolean;onRootBack?:()=>void;shown:()=>void;done:(final?:FinalStep)=>void};

export function receiveTourMessage(data:string,{shown,done,openSample}:TourProps){
  if(data==='sample:artwork')return openSample('artwork');
  if(data==='sample')return openSample();
  if(data==='shown')return shown();
  if(data==='login')return done();
  const promo=/^promo:(\d{6}):(?=account:)/.exec(data);
  if(promo)data=data.slice(promo[0].length);
  const match=/^account:([1-9][0-9]?):(#[0-9a-f]{6})(?::(children|own)(?::([^:]{1,250}))?)?$/i.exec(data);
  if(!match)return;
  const step:FinalStep={count:Number(match[1]),color:match[2]};
  if(promo)step.promo=promo[1];
  if(match[3])step.childAlbums=match[3].toLowerCase()==='children';
  if(match[4]){
    const names=match[4].split('|');
    if(!validAlbums(names))return;
    step.albums=names;
  }
  done(step);
}

const allowedAlbums=new Set(['Christmas cards','Birthday cards','Wedding cards','Family cards','Christmas','Birthdays','Our wedding','Family','First drawings','School artwork','Paintings','Preschool','Arts & crafts','Little masterpieces']);
function validAlbums(value:unknown):value is string[]{
  return Array.isArray(value)&&value.length<=allowedAlbums.size&&value.every(n=>allowedAlbums.has(n));
}

// A signed-out demo is a separate navigation screen. Keep just the
// onboarding default and any explicit switch change with its account form,
// never in URL parameters or persistent device preferences.
export type SampleAlbums={enabled?:boolean};
let sample:SampleAlbums|undefined;
export function openSampleAlbums(choice:SampleAlbums){sample=choice;}
export function sampleAlbums(){return sample;}
export function closeSampleAlbums(choice:SampleAlbums){
  if(sample===choice)sample=undefined;
}

// A normal sign-in has no survey choice. Only apply a choice to its own session.
let pending:{session:string;enabled:boolean;albums?:string[]}|undefined;
export async function activateWithAlbumChoice(session:string,enabled:boolean|undefined,activate:()=>Promise<unknown>,albums?:string[]){
  pending=enabled===undefined?undefined:{session,enabled,albums};
  try{await activate();}
  catch(error){
    if(pending?.session===session)pending=undefined;
    throw error;
  }
}
export function takeAlbumChoice(session:string,create?:(names:string[])=>void){
  if(pending?.session!==session)return;
  const {enabled,albums}=pending;
  pending=undefined;
  if(albums?.length)create?.(albums);
  return enabled;
}

const redirectKey='foldkeep.albumChoice';
export function albumReturnUrl(origin:string,storage:Storage,enabled:boolean,albums?:string[]){
  const ref=crypto.randomUUID();
  storage.setItem(redirectKey,JSON.stringify({ref,enabled,albums,expires:Date.now()+15*60*1000}));
  return origin+'/?albumSetup='+ref;
}

export function resumeAlbumChoice(session:string,ref:string,storage:Storage){
  const raw=storage.getItem(redirectKey);
  if(!raw)return;
  storage.removeItem(redirectKey);
  try{
    const draft=JSON.parse(raw);
    if(ref&&draft?.ref===ref&&draft.expires>Date.now()&&typeof draft.enabled==='boolean')
      pending={session,enabled:draft.enabled,albums:validAlbums(draft.albums)?draft.albums:undefined};
  }catch{ /* Ignore incomplete browser state. */ }
}
