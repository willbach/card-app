type Storage = {
  removeItem(key:string): Promise<void>;
  getItem(key:string): Promise<string|null>;
  setItem(key:string,value:string): Promise<void>;
};

export function hintHistory(storage:Storage) {
  const seen=new Set<string>();
  const walkthrough=['sample','turned','demoAdd'];
  const key=(scope:string,screen:string)=>{
    const version=scope==='demo'&&walkthrough.includes(screen)?'v2':'v1';
    return 'foldkeep.hints.'+version+'.'+encodeURIComponent(scope)+'.'+screen;
  };
  return {
    async resetWalkthrough(){
      await Promise.all(walkthrough.map(async screen=>{
        const id=key('demo',screen);
        seen.delete(id);
        await storage.removeItem(id).catch(()=>{});
      }));
    },
    async unseen(scope:string,screen:string) {
      const id=key(scope,screen);
      if(seen.has(id))return false;
      try {
        if(await storage.getItem(id))seen.add(id);
      } catch { /* Still offer help once during this session. */ }
      return !seen.has(id);
    },
    shown(scope:string,screen:string) {
      const id=key(scope,screen);
      if(seen.has(id))return;
      seen.add(id);
      void storage.setItem(id,'1').catch(()=>{});
    },
  };
}

export type Box={x:number;y:number;width:number;height:number};
export function spotlight(frame:Box,target:Box) {
  const left=Math.max(3,target.x-frame.x-5);
  const top=Math.max(3,target.y-frame.y-5);
  const right=Math.min(frame.width-3,target.x-frame.x+target.width+5);
  const bottom=Math.min(frame.height-3,target.y-frame.y+target.height+5);
  if(!target.width||!target.height||right<=left||bottom<=top)return null;
  return {left,top,width:right-left,height:bottom-top};
}
