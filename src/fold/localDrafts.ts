import type {Snapshot} from './draftBook';

export type DraftRef={id:string;data:Snapshot};
type Row={id:string;title:string;updatedAt:number;file:string};
type Store={
  keys:()=>Promise<readonly string[]>;
  get:(key:string)=>Promise<string|null>;
  set:(key:string,value:string)=>Promise<void>;
  remove:(key:string)=>Promise<void>;
};
const prefix='foldkeep.sample.draft.v1.';
const valid=(key:string)=>/^[a-zA-Z0-9_-]+$/.test(key);

// Keep only the small index in preferences. Publish a new photo file before
// replacing the index so an interrupted update leaves the last draft usable.
export function localDrafts(index:Store,files:Omit<Store,'keys'>,uuid:()=>string){
  async function row(id:string):Promise<Row|null>{
    if(!valid(id))throw Error('Invalid draft');
    const raw=await index.get(prefix+id);
    if(!raw)return null;
    const value=JSON.parse(raw);
    if(value.id!==id||!valid(value.file)||typeof value.title!=='string')throw Error('Invalid draft');
    return value;
  }
  async function list(){
    const keys=(await index.keys()).filter(key=>key.startsWith(prefix));
    const rows=await Promise.all(keys.map(key=>row(key.slice(prefix.length))));
    return rows.filter((item):item is Row=>!!item).sort((a,b)=>b.updatedAt-a.updatedAt);
  }
  async function save({id,data}:DraftRef){
    const state=data.state;
    if(!state)throw Error('No editable scan');
    const old=await row(id);
    const file=uuid();
    const title=state.draft?.title.trim()||(state.batch?'Batch scan':state.format==='artwork'?'Artwork':'Card');
    try{
      await files.set(file,JSON.stringify(data));
      await index.set(prefix+id,JSON.stringify({id,file,title,updatedAt:Date.now()}));
    }catch(error){
      await files.remove(file).catch(()=>{});
      throw error;
    }
    if(old)await files.remove(old.file).catch(()=>{});
  }
  async function open(id:string):Promise<Snapshot>{
    const item=await row(id);
    const raw=item&&await files.get(item.file);
    const data=raw&&JSON.parse(raw);
    if(data?.schema!==1||!data.state||!Array.isArray(data.state.faces)||!Array.isArray(data.state.queue))throw Error('Unavailable scan');
    return data;
  }
  async function remove(id:string){
    const old=await row(id);
    if(!old)return;
    await files.remove(old.file);
    await index.remove(prefix+id);
  }
  return {list,open,save,remove};
}
