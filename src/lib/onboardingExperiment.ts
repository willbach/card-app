type Storage={
  getItem(key:string):Promise<string|null>;
  setItem(key:string,value:string):Promise<void>;
  removeItem(key:string):Promise<void>;
};
type Send=(event:'shown'|'complete',id:string,token?:string)=>Promise<void>;
export const seenKey='foldkeep.onboarding.v1';
type State={id:string;shown?:boolean;sent?:boolean;owner?:string};

export function experiment(storage:Storage,uuid:()=>string,send:Send,preview:boolean){
  // Sandbox assignments must never be reported as production enrollments.
  const key=preview?'foldkeep.preview.experiment.v1':'foldkeep.experiment.v1';
  const seen=preview?'foldkeep.preview.onboarding.v1':seenKey;
  // Serialize state changes across remounts, a quick login and foreground retries.
  let tail=Promise.resolve();
  function queue<T>(task:()=>Promise<T>){
    const pending=tail.then(task);
    tail=pending.then(()=>{},()=>{});
    return pending;
  }
  async function read():Promise<State|null>{
    const raw=await storage.getItem(key);
    return raw?JSON.parse(raw):null;
  }
  const save=(state:State)=>storage.setItem(key,JSON.stringify(state));
  const variant=(state:State)=>parseInt(state.id[0],16)<8?'A' as const:'B' as const;
  // Read an existing assignment without enrolling a visitor or logging an exposure.
  function assignment(){
    return queue(async()=>{
      const state=await read();
      return state?variant(state):undefined;
    }).catch(()=>undefined);
  }
  function start(){
    return queue(async()=>{
      if(await storage.getItem(seen))return 'returning' as const;
      const state=await read()??{id:uuid()};
      await save(state);
      return variant(state);
    });
  }
  function sync(shown=false,account?:{id:string;token:()=>Promise<string|null>}){
    if(preview)return Promise.resolve();
    return queue(async()=>{
      const state=await read();
      if(!state || (!shown && !state.shown))return;
      if(state.owner && account && state.owner!==account.id)return;
      if(shown)state.shown=true;
      if(account)state.owner=account.id;
      await save(state);
      if(!state.sent){
        await send('shown',state.id);
        state.sent=true;
        await save(state);
      }
      if(account){
        const token=await account.token();
        if(!token)return;
        await send('complete',state.id,token);
        await storage.setItem(seen,'1');
        await storage.removeItem(key);
      }
    }).catch(()=>{}); // Retry on foreground or next launch. Never block authentication.
  }
  const finish=()=>queue(()=>storage.setItem(seen,'1')).catch(()=>{});
  const reset=()=>queue(async()=>{
    await storage.removeItem(key);
    await storage.removeItem(seen);
  });
  return {start,assignment,sync,finish,reset};
}
