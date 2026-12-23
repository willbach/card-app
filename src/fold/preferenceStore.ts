type Preferences={reduceMotion:boolean;suggestions:boolean;theme:number};
type Storage={getItem:(key:string)=>Promise<string|null>;setItem:(key:string,value:string)=>Promise<void>};
const defaults=():Preferences=>({reduceMotion:false,suggestions:false,theme:0});
function read(value:string|null):Preferences{
  const data=JSON.parse(value??'{}');
  return {reduceMotion:data?.reduceMotion===true,suggestions:data?.suggestions===true,
    theme:[0,1,2].includes(data?.theme)?data.theme:0};
}

// Store only display preferences. Queue each patch behind the initial read
// so a fast change cannot erase other choices or cross an account switch.
export function preferenceStore(storage:Storage,notify:(value:Preferences)=>void){
  let queue=Promise.resolve();
  const create=(key='')=>({key,value:defaults(),patch:{} as Partial<Preferences>,loaded:!key});
  let current=create();
  async function load(target:typeof current){
    if(target.loaded)return;
    const restored=read(await storage.getItem(target.key));
    target.loaded=true;
    target.value={...restored,...target.patch};
    if(current===target)notify(target.value);
  }
  async function write(target:typeof current){
    await load(target);
    await storage.setItem(target.key,JSON.stringify(target.value));
  }
  function attach(scope?:string){
    const key=scope&&scope!=='preview'?'fk.preferences.v1.'+scope:'';
    const target=current=create(key);
    notify(target.value);
    if(key)queue=queue.then(()=>load(target)).catch(()=>{});
    return ()=>{
      if(current===target){
        current=create();
        notify(current.value);
      }
    };
  }
  function change(patch:Partial<Preferences>){
    const target=current;
    target.patch={...target.patch,...patch};
    target.value={...target.value,...patch};
    notify(target.value);
    if(target.key)queue=queue.then(()=>write(target)).catch(()=>{});
  }
  function save(){
    const target=current;
    if(!target.key)return Promise.resolve(true);
    const confirmed=queue.then(async()=>{
      if(current!==target)return false;
      await write(target);
      const expected=target.value;
      const actual=await storage.getItem(target.key);
      return current===target&&target.value===expected&&actual===JSON.stringify(expected);
    }).catch(()=>false);
    queue=confirmed.then(()=>{});
    return confirmed;
  }
  return {attach,change,save,settled:()=>queue};
}
