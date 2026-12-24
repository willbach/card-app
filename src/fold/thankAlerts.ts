// Only opaque reminder ids and dates cross the notification boundary. A card
// can have a shared reminder and independent, currently inactive sender notes.
export type ThankAlert={id:string;reminderDate:string;later?:{at:number;stamp:string}};
type Active={id:string;date:string;laterAt?:number;minimum?:number};
const effective=(note:Active,saved=0)=>{
  const later=Math.max(saved,note.laterAt??0);
  return later?Math.max(note.minimum??0,later):undefined;
};
export function reconcileThanks(current:ThankAlert[],known:Set<string>,active:Active[],retired?:ReadonlySet<string>){
  // The catalog can confirm a deletion before the card leaves the UI, or
  // after reopening with a failed reminder write. Never revive that schedule.
  const wanted=new Map(active.filter(a=>!retired?.has(a.id)).map(a=>[a.id,a]));
  const next:ThankAlert[]=[];
  for(const item of current){
    const note=wanted.get(item.id);
    // Other catalog pages may still be loading. Only remove reminders that
    // this collection has actually seen (including cleared or deleted ones).
    if(note){
      const sameDay=note.date===item.reminderDate;
      const at=sameDay?item.later?.at:undefined;
      const nextAt=effective(note,at);
      if(nextAt&&nextAt!==at){
        next.push({id:item.id,reminderDate:note.date,later:{at:nextAt,stamp:'sent'}});
      }else next.push(sameDay?item:{id:item.id,reminderDate:note.date});
      wanted.delete(item.id);
    }else if(!known.has(item.id)&&!retired?.has(item.id))next.push(item);
  }
  for(const note of wanted.values()){
    const {id,date}=note;
    const laterAt=effective(note);
    next.push({id,reminderDate:date,...(laterAt?{later:{at:laterAt,stamp:'sent'}}:{})});
  }
  return next.length===current.length&&next.every((item,i)=>item===current[i])?current:next;
}

export function thankAlertMatches(alert:ThankAlert,date:string,due:number,response:{id:string;stamp:string;at:number}){
  return alert.id===response.id&&alert.reminderDate===date&&response.stamp==='sent'&&due===response.at;
}
