import type {Card,IndividualNote,ThankReminder} from './shared';

type Schedule={
  today:Date;
  time:string;
  thankRows:ReadonlyArray<{note:ThankReminder;due:Date}>;
};

export function pendingOrder(
  cards:Card[], {today,time,thankRows}:Schedule,
  reminders:(card:Card)=>ThankReminder[],
  dueDate:(date:string,time:string,scheduled?:number,edited?:number)=>Date|undefined,
){
  const scheduled=new Map(thankRows.map(row=>[row.note.id,row]));
  const due=new Map<string,number>();
  const overdue=new Set<string>();
  // A note due today stays in today's queue after the alert fires.
  const midnight=new Date(today.getFullYear(),today.getMonth(),today.getDate()).getTime();
  const rank=(at:number)=>at>=midnight?0:1;
  const compare=(a?:number,b?:number)=>a===undefined?Number(b!==undefined):
    b===undefined?-1:rank(a)-rank(b)||a-b;

  // Group by card as before, using the next active sender's reminder. While
  // a local edit is syncing, ignore any stale snooze from its previous date.
  const ordered=cards.map(card=>{
    let first:number|undefined;
    for(const note of reminders(card)){
      const row=scheduled.get(note.id);
      const saved=row?.note.date===note.date?+row.due:undefined;
      const date=dueDate(note.date,time,saved,note.laterAt);
      if(!date||!Number.isFinite(+date))continue;
      due.set(note.id,+date);
      if(+date<midnight)overdue.add(note.id);
      if(compare(+date,first)<0)first=+date;
    }
    return {card,first};
  }).sort((a,b)=>compare(a.first,b.first));
  const when=(note:IndividualNote)=>note.thankReminder?due.get(note.thankReminder.id):undefined;
  return {
    cards:ordered.map(item=>item.card),
    overdue,
    compareNotes:(a:IndividualNote,b:IndividualNote)=>Number(a.sent)-Number(b.sent)||compare(when(a),when(b)),
  };
}

export type PendingOrder=ReturnType<typeof pendingOrder>;
