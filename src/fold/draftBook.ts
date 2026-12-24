import type {ThankRecord} from './senders';
import {fromByteArray,toByteArray} from 'base64-js';
import type {Card} from './shared';
import type {ImageSourcePropType} from 'react-native';
import type {CapturedPhoto,CropEdit} from './Crop';
import type {AlbumBackup} from './Covers';

export type Face={original:ImageSourcePropType; turns:number; label:string; extra:boolean; edit?:CropEdit};
export type Pending={original:CapturedPhoto;guide?:import('./Crease').Guide;suggestion?:import('./Crease').Guide;pair?:[CropEdit,CropEdit];needsSplit?:boolean;edit?:CropEdit;confirmed:boolean;automatic:boolean};
export type ScanState={
  stage:'choose'|'lens'|'review'|'details'|'saved';format:Card['format'];batch:boolean;later:boolean;
  count:number;queue:Card[];position:number;draft:Card|null;faces:Face[];index:number;
  photoTurns:number;both:boolean;pending:Pending|null;initialAlbum?:string;
  retake:boolean;adding:boolean;addingBack?:boolean;insideSlot?:1|2;newFold?:'folded'|'top';deleting:boolean;originals:Face[]|null;
  reviewBatch:boolean;reviewLater:boolean;
};
export const catalogId='foldkeep-albums-v1';
export type Snapshot={schema:1;deletedCards?:string[];retiredReminders?:string[];people?:import('./people').PeopleSnapshot;birthdays?:[string,string][];childAlbums?:boolean;portraits?:[string,{uri:string}|null][];catalog?:[string,string][];thankYous?:[string,ThankRecord][];state?:ScanState;completed:Card[];albums:AlbumBackup};
type Summary={kind:'single'|'batch'|'completed'|'catalog';title:string;subtitle:string;cards:number;finished?:number};
type Listing={id:string;summary:Summary;version:number;updatedAt:number};
type Manifest=Listing&{payload:{mutation:string;snapshot:unknown};imageIds:string[]};
type Status='session'|'pending'|'saved'|'error'|'conflict'|'loading'|'removing'|'oversize'|'removeError'|'loadError';
export type Entry=Listing&{status:Status;local?:Snapshot;uploaded:Set<string>;dirty?:boolean;busy?:Promise<void>;
  confirmationUntil?:number;removing?:boolean;timer?:ReturnType<typeof setTimeout>;attempt?:string;remote?:string};
export type Transport=<T>(path:string,method?:string,body?:object)=>Promise<T>;
const statusOf=(error:unknown)=>(error as {status?:number}|null)?.status;
const prefix='data:image/jpeg;base64,';
const validId=(id:string)=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(id);
const validListing=(value:Listing)=>validId(value.id)&&Number.isInteger(value.version)&&
  typeof value.summary?.title==='string'&&typeof value.summary.subtitle==='string'&&
  ['single','batch','completed','catalog'].includes(value.summary.kind);

function summarize({state:s,completed,catalog}:Snapshot):Summary{
  if(catalog)return {kind:'catalog',title:'Albums',subtitle:'Album covers and sections',cards:0};
  if(!s)return {kind:'completed',title:completed[0].title,subtitle:completed.length+' saved',cards:completed.length};
  const cards=s.queue.length+completed.length;
  const subtitle=[s.count?s.count+' saved':'',s.queue.length?s.queue.length+' queued':'',
    s.stage==='details'?'Card '+(s.position+1)+' of '+s.queue.length:
    s.stage==='review'?'Review scans':s.pending?'Check photo':s.faces.length?s.faces.length+(s.faces.length===1?' photo':' photos'):''].filter(Boolean).join(' · ');
  return {kind:s.batch?'batch':'single',title:s.batch?'Batch scan':s.draft?.title.trim()||
    ({artwork:'Artwork',folded:'Folded card',top:'Top-fold card',invitation:'Invitation',postcard:'Postcard',photo:'Photo card'})[s.format],
    subtitle,cards,finished:completed.length};
}

// Local snapshots are immutable React state, never written to a device store.
// The cloud manifest references immutable blobs, so metadata edits do not
// retransmit images and an interrupted upload leaves the last version readable.
export class DraftBook {
  entries=new Map<string,Entry>();
  readonly deletedCards=new Set<string>();
  readonly retiredReminders=new Set<string>();
  private deleting=false;
  private publishingDeletion=false;
  private ids=new WeakMap<object,string>();
  private listeners=new Set<()=>void>();
  private revision=0;
  private uuid:()=>string;
  private request?:Transport;
  private incoming:Snapshot[]=[];
  catalogReady=false;
  listError=false;
  listStatus?:number;
  listing=false;
  constructor(uuid:()=>string,request?:Transport){this.uuid=uuid;this.request=request;}
  get cloud(){return !!this.request;}
  subscribe=(cb:()=>void)=>{this.listeners.add(cb);return ()=>{this.listeners.delete(cb);};};
  read=()=>this.revision;
  private changed(){this.revision++;this.listeners.forEach(cb=>cb());}
  // Retry a transient read once. Never replay a mutation or retry invalid data.
  private async readCloud<T>(path:string):Promise<T>{
    const request=this.request!;
    try{return await request<T>(path);}
    catch(error){
      const status=statusOf(error);
      if(status!==undefined&&status!==0&&status!==408&&status<500)throw error;
      await new Promise(resolve=>setTimeout(resolve,750));
      return request<T>(path);
    }
  }
  async list(){
    if(!this.request||this.listing||this.deleting)return;
    this.listing=true;this.listError=false;this.listStatus=undefined;this.changed();
    try{
      const data=await this.readCloud<{drafts:Listing[]}>('');
      for(const row of data.drafts){
        if(!validListing(row))continue;
        const old=this.entries.get(row.id);
        if([...this.entries.values()].some(entry=>entry.remote===row.id))continue;
        if(!old||((!old.local||row.id===catalogId)&&old.status==='saved'&&!old.busy&&!old.dirty&&row.version>old.version))
          this.entries.set(row.id,{...row,status:'saved',uploaded:new Set()});
      }
      // Resolve the album catalog first, then the newest scans. A draft can
      // contain both completed cards and an unfinished batch. Older summaries
      // count queued and completed cards together, so inspect either kind.
      const rows=[...this.entries.values()].filter(e=>!e.local&&!e.removing&&
        (e.summary.kind==='catalog'||e.summary.kind==='completed'||(e.summary.finished??e.summary.cards)>0))
        .sort((a,b)=>Number(b.summary.kind==='catalog')-Number(a.summary.kind==='catalog')||b.updatedAt-a.updatedAt);
      for(const row of rows){
        await this.open(row.id);
        // A missing catalog may hide a deletion that still needs image cleanup.
        if(row.summary.kind==='catalog'&&!row.local)break;
      }
      this.catalogReady=![...this.entries.values()].some(e=>e.summary.kind==='catalog'&&!e.local);
    }catch(error){this.listError=true;this.listStatus=statusOf(error);}
    finally{this.listing=false;this.changed();}
  }
  takeIncoming(){
    const snapshots=this.incoming.splice(0).map(data=>this.prune(data)).filter(data=>data.state||data.catalog||data.completed.length);
    const cards=new Map<string,Card>();
    for(const data of snapshots)for(const card of [...data.completed].reverse())
      if(!cards.has(card.id))cards.set(card.id,card);
    return {snapshots,cards:[...cards.values()]};
  }
  async open(id:string){
    const e=this.entries.get(id);
    if(!e||e.removing||e.status==='loading')return;
    if(e.local)return e.local;
    if(!this.request)return;
    e.status='loading';this.changed();
    try{
      const row=await this.readCloud<Manifest>('/'+id);
      if(!validListing(row)||row.id!==id||row.imageIds.some(x=>!validId(x)))throw Error();
      const photos=new Map<string,string>();
      for(const imageId of row.imageIds){
        const bytes=await this.readCloud<ArrayBuffer>('/'+id+'/images/'+imageId);
        photos.set(imageId,prefix+fromByteArray(new Uint8Array(bytes)));
      }
      const payload:Snapshot=JSON.parse(JSON.stringify(row.payload.snapshot),(_,value)=>{
        if(value&&typeof value==='object'&&'uri' in value){
          const imageId=value.$image;
          if(!photos.has(imageId)||value.uri!==null)throw Error();
          const photo={width:value.width,height:value.height,uri:photos.get(imageId)};
          this.ids.set(photo,imageId);
          return photo;
        }
        return value;
      });
      if(payload.schema!==1||!Array.isArray(payload.completed)||!Array.isArray(payload.albums)||
        (row.summary.kind==='catalog'?!Array.isArray(payload.catalog):!payload.state&&!payload.completed.length)||
        payload.thankYous&&(!Array.isArray(payload.thankYous)||payload.thankYous.some(row=>!Array.isArray(row)||typeof row[0]!=='string'||!row[1]||!Array.isArray(row[1].individualNotes)))||
        payload.completed.some(c=>!c||typeof c.id!=='string'||!Array.isArray(c.images))||
        payload.albums.some(record=>!Array.isArray(record)||typeof record[0]!=='string'||!Array.isArray(record[1]?.children)||!Array.isArray(record[2])))throw Error();
      if(payload.state){
        const s=payload.state;
        if(!['choose','lens','review','details'].includes(s.stage)||!Array.isArray(s.faces)||!Array.isArray(s.queue)||
          s.stage==='details'&&!s.queue[s.position]||s.stage==='review'&&!s.draft||
          (s.retake||s.originals)&&!s.faces[s.index])throw Error();
      }
      if(payload.catalog){
        for(const keys of [payload.deletedCards,payload.retiredReminders]){
          if(keys!==undefined&&(!Array.isArray(keys)||!keys.every(validId)))throw Error();
        }
        for(const key of payload.deletedCards??[])this.deletedCards.add(key);
        for(const key of payload.retiredReminders??[])this.retiredReminders.add(key);
      }
      const incoming=this.prune(payload);
      if(incoming.state||incoming.catalog||incoming.completed.length)this.incoming.push(incoming);
      e.local=payload;e.summary=row.summary;e.version=row.version;e.updatedAt=row.updatedAt;
      e.uploaded=new Set(row.imageIds);e.status='saved';
      if(payload.completed.some(card=>this.deletedCards.has(card.id))){
        await this.cleanEntry(e);
        return this.entries.get(id)?.local;
      }
      return payload;
    }catch{e.status='loadError';}
    finally{this.changed();}
  }
  updatePhotos(card:Card){
    this.updateSaved(card,true);
  }
  updateSaved(card:Card,photosOnly=false,changes:AlbumBackup=[]){
    if(!this.cloud)return;
    for(const entry of this.entries.values()){
      const local=entry.local;
      if(!local?.completed.some(c=>c.id===card.id))continue;
      // Preserve unfinished batch state, other cards and independently edited metadata.
      const completed=local.completed.map(c=>c.id===card.id
        ? photosOnly?{...c,format:card.format,images:card.images,faceLabels:card.faceLabels}:{...card,format:c.format,images:c.images,faceLabels:c.faceLabels}:c);
      const albums=new Map(local.albums.map(row=>[row[0],row]));
      for(const row of changes)albums.set(row[0],row);
      this.put(entry.id,{...local,completed,albums:[...albums.values()]});
      void this.flush(entry.id);
      return;
    }
  }
  put(id:string,local:Snapshot){
    const previous=this.entries.get(id);
    if(previous?.removing)return;
    if(!this.cloud&&!local.state){this.entries.delete(id);this.changed();return;}
    local=this.prune(local);
    if(!local.state&&!local.catalog&&!local.completed.length)return;
    const summary=summarize(local);
    const e:Entry=previous??{id,summary,version:0,updatedAt:Date.now(),status:'session',uploaded:new Set()};
    e.local=local;e.summary=summary;e.updatedAt=Date.now();
    e.confirmationUntil=undefined;
    this.entries.set(id,e);
    if(this.cloud){
      e.dirty=true;
      if(e.status!=='conflict'){
        e.status='pending';
        if(!e.timer)e.timer=setTimeout(()=>{e.timer=undefined;void this.flush(id);},300);
      }
    }
    this.changed();
  }
  private async upload(e:Entry){
    const id=e.remote??e.id;
    const request=this.request!;
    const photos=new Map<string,string>();
    const snapshot=JSON.parse(JSON.stringify(e.local,(_,value)=>{
      if(value&&typeof value==='object'&&'uri' in value){
        if(!value.uri.startsWith(prefix))throw Error();
        const key=this.ids.get(value)??this.uuid();
        this.ids.set(value,key);photos.set(key,value.uri);
        return {width:value.width,height:value.height,uri:null,$image:key};
      }
      return value;
    }));
    const summary=e.summary;
    for(const [key,uri] of photos){
      if(e.removing)return;
      if(e.uploaded.has(key))continue;
      const bytes=toByteArray(uri.slice(prefix.length));
      await request('/'+id+'/images/'+key,'PUT',bytes);
      e.uploaded.add(key);
    }
    const mutation=this.uuid();
    const previous=e.attempt;
    e.attempt=mutation;
    try{
      const row=await request<Manifest>('/'+id,'PUT',{version:e.version,summary,payload:{snapshot,mutation},imageIds:[...photos.keys()]});
      e.version=row.version;e.attempt=undefined;
      e.uploaded=new Set(photos.keys());
    }catch(err){
      if(statusOf(err)===409){
        // A lost response can be reconciled, but never overwrite another phone's edits.
        const row=await request<Manifest>('/'+id).catch(err=>{
          if(statusOf(err)===404){
            e.uploaded.clear();
            if(e.version)e.status='conflict';
          }
          throw err;
        });
        if(row.version===e.version){e.uploaded.clear();throw err;}
        if(previous&&row.payload.mutation===previous){
          e.version=row.version;e.dirty=true;e.attempt=undefined;return;
        }
        e.status='conflict';
      }
      throw err;
    }
  }
  async flush(id:string):Promise<void>{
    const e=this.entries.get(id);
    if(!this.request||!e||id===catalogId&&this.publishingDeletion)return;
    if(e.timer){clearTimeout(e.timer);e.timer=undefined;}
    if(e.busy){await e.busy;return;}
    if(!e.dirty||e.status==='conflict'||e.removing)return;
    e.status='pending';
    e.busy=(async()=>{
      try{
        while(e.dirty&&!e.removing){
          e.dirty=false;
          await this.upload(e);
        }
        if(!e.removing){
          e.status='saved';
          // Only a completed upload starts the transient scanner confirmation.
          // Opening a saved record or returning to it must not restart the timer.
          if(e.summary.kind==='completed'&&e.version>0)e.confirmationUntil=Date.now()+2500;
        }
      }catch(err){
        e.dirty=true;
        if(!e.removing&&e.status!=='conflict')e.status=statusOf(err)===413?'oversize':'error';
      }finally{e.busy=undefined;this.changed();}
    })();
    this.changed();
    await e.busy;
  }
  // A save already in flight may have captured an earlier page or form value.
  // Wait for the upload loop and any queued replacement before leaving the scanner.
  async confirm(id:string):Promise<boolean>{
    const entry=this.entries.get(id);
    if(!entry?.local||entry.removing||id===catalogId&&this.publishingDeletion)return false;
    if(!this.cloud)return entry.status==='session';
    do{
      await this.flush(id);
      if(this.entries.get(id)!==entry||entry.removing||entry.status!=='pending'&&entry.status!=='saved')return false;
    }while(entry.busy||entry.dirty);
    return entry.status==='saved'&&entry.version>0;
  }
  flushAll(){for(const id of this.entries.keys())void this.flush(id);}
  retry(id:string){
    const e=this.entries.get(id);
    if(!e)return;
    if(e.removing)return void this.remove(id);
    if(e.status==='conflict'){
      // Use a separate cloud key while the current scanner keeps its stable local key.
      e.remote=this.uuid();e.version=0;e.uploaded.clear();e.status='pending';e.attempt=undefined;
    }
    if(e.status==='error')e.uploaded.clear();
    void this.flush(id);
  }
  // Keep opaque tombstones in the catalog, never in the card or image blobs.
  // This also filters a late scanner autosave, an older duplicate or a stale
  // thank-you edit after the original scan document has already been removed.
  private prune(data:Snapshot):Snapshot{
    if(!this.deletedCards.size&&!this.retiredReminders.size)return data;
    const completed=data.completed.filter(c=>!this.deletedCards.has(c.id));
    const removed=data.completed.length-completed.length;
    const next={...data,completed};
    if(removed&&data.state)next.state={...data.state,count:Math.max(0,data.state.count-removed)};
    if(data.thankYous)next.thankYous=data.thankYous.filter(([id])=>!this.deletedCards.has(id));
    if(data.catalog){
      next.deletedCards=[...this.deletedCards];
      next.retiredReminders=[...this.retiredReminders];
    }
    return next;
  }
  private async cleanEntry(entry:Entry){
    if(!entry.local||entry.removing||!entry.local.completed.some(c=>this.deletedCards.has(c.id)))return;
    const data=this.prune(entry.local);
    if(!data.completed.length&&!data.state&&!data.catalog){
      // A failed DELETE remains retryable, without retaining its old title or images.
      entry.local=undefined;
      entry.summary={kind:'completed',title:'Deleted card',subtitle:'',cards:0};
      await this.remove(entry.id);
    }else{
      // The upload serializer retains every image still referenced anywhere,
      // including queued cards, unfinished pages and shared originals.
      this.put(entry.id,data);
      await this.flush(entry.id);
    }
  }
  async deleteCard(id:string,reminders:string[]=[]):Promise<boolean>{
    if(!validId(id)||this.deleting||this.listing||this.listError)return false;
    const targets=[...this.entries.values()].filter(e=>e.local?.completed.some(c=>c.id===id));
    if(this.request&&!targets.length)return this.deletedCards.has(id);
    if(this.request&&!this.catalogReady){
      await this.list();
      if(this.deleting||this.listing||this.listError||!this.catalogReady)return false;
    }
    this.deleting=true;
    try{
      const retired=new Set([...this.retiredReminders,...reminders.filter(validId)]);
      const remember=(item:Card|ThankRecord)=>{
        for(const r of [item.thankReminder,...(item.individualNotes??[]).map(n=>n.thankReminder)])
          if(r&&validId(r.id))retired.add(r.id);
      };
      if(this.request){
        if(!this.catalogReady||this.listError)return false;
        for(const entry of targets)if(!await this.confirm(entry.id))return false;
        const catalog=this.entries.get(catalogId);
        if(catalog&&!await this.confirm(catalogId))return false;
        this.publishingDeletion=true;
        const base:Snapshot=catalog?.local??{schema:1,completed:[],catalog:[],albums:[]};
        for(const [key,note] of base.thankYous??[])if(key===id)remember(note);
        const albums=new Map(base.albums.map(row=>[row[0],row]));
        for(const entry of targets){
          if(!entry.local||entry.removing||entry.dirty||entry.status!=='saved')return false;
          for(const card of entry.local.completed)if(card.id===id)remember(card);
          // Legacy scans can be the sole record of an album. Never merge an
          // old backup into a catalog where the user may have deleted it.
          if(!catalog)for(const row of entry.local.albums)if(!albums.has(row[0]))albums.set(row[0],row);
        }
        const data:Snapshot={...base,albums:[...albums.values()],deletedCards:[...this.deletedCards,id],
          retiredReminders:[...retired],thankYous:base.thankYous?.filter(([key])=>key!==id)};
        // Stage separately: a rejected write must never enter the autosave queue.
        const candidate:Entry={id:catalogId,summary:summarize(data),local:data,status:'saved',updatedAt:Date.now(),
          uploaded:new Set(catalog?.uploaded),version:catalog?.version??0};
        try{await this.upload(candidate);}
        catch(error){
          if(statusOf(error)===409||!candidate.attempt)return false;
          // The server might have committed the request before the connection dropped.
          const row=await this.request<Manifest>('/'+catalogId);
          if(row.payload.mutation!==candidate.attempt)return false;
          candidate.version=row.version;
        }
        const latest=this.entries.get(catalogId);
        if(latest?.dirty){
          latest.version=candidate.version;
          latest.uploaded=candidate.uploaded;
        }else this.entries.set(catalogId,candidate);
      }
      this.deletedCards.add(id);
      for(const key of retired)this.retiredReminders.add(key);
      const current=this.entries.get(catalogId);
      if(current?.local)current.local=this.prune(current.local);
      this.incoming=this.incoming.map(data=>this.prune(data));
      this.changed();
      for(const entry of targets)await this.cleanEntry(entry);
      return true;
    }catch{return false;}
    finally{
      this.deleting=false;
      if(this.publishingDeletion){
        this.publishingDeletion=false;
        if(this.entries.get(catalogId)?.dirty)void this.flush(catalogId);
      }
    }
  }
  async discard(id:string){
    const e=this.entries.get(id);
    if(!e)return;
    // A standard batch can already contain saved cards. Drop only the unfinished part.
    if(e.summary.kind!=='completed'&&e.summary.cards){
      const local=await this.open(id);
      if(!local)return;
      if(local.completed.length){
        this.put(id,{schema:1,completed:local.completed,albums:local.albums});
        return this.flush(id);
      }
    }
    return this.remove(id);
  }
  async remove(id:string){
    const e=this.entries.get(id);
    if(!e)return;
    if(e.timer)clearTimeout(e.timer);
    if(this.request){
      e.removing=true;e.status='removing';this.changed();
      if(e.busy)await e.busy;
      try{await this.request('/'+(e.remote??id)+'?version='+e.version,'DELETE');}
      catch(err){
        if(statusOf(err)!==404){e.status='removeError';this.changed();return;}
      }
    }
    this.entries.delete(id);this.changed();
  }
}
