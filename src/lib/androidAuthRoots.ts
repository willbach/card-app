// Fabric can start a replacement surface in the same JS runtime before the
// previous one unmounts. Clerk permits only one live provider per runtime.
export function createAuthRoots(){
  const roots=new Map<symbol,()=>void>();
  let owner:symbol|undefined;
  const notify=()=>{for(const update of roots.values())update();};
  return {
    subscribe(id:symbol,update:()=>void){
      roots.set(id,update);
      notify();
      return ()=>{roots.delete(id);notify();};
    },
    active(id:symbol){
      return (!owner||id===owner)&&Array.from(roots.keys())[roots.size-1]===id;
    },
    mounted(id:symbol){owner=id;},
    released(id:symbol){
      if(owner!==id)return;
      owner=undefined;
      // Let all passive cleanups (including Clerk's own guard) finish first.
      queueMicrotask(notify);
    },
  };
}
