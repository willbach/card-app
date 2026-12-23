import type { Card, ThankReminder } from './shared';

// Each field represents one person or household. A comma or ampersand can
// legitimately be part of a name, so only explicit rows separate people.
export function distinctNames(values: string[]) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of values) {
    const name = raw.trim();
    const key = senderKey(name);
    if (name && !seen.has(key)) {
      seen.add(key);
      result.push(name);
    }
  }
  return result;
}

export function senderNames(card: Card) {
  const names = distinctNames([card.sender, ...(card.additionalSenders ?? [])]);
  return names.filter(name=>senderKey(name)!=='unknown');
}

export function correspondents(card: Card) {
  if(card.format==='artwork')return [];
  if(!card.sent)return senderNames(card);
  const recipient=card.recipient?.trim();
  return recipient&&senderKey(recipient)!=='unknown'?[recipient]:[];
}

export function peopleNames(cards:Card[]){
  return distinctNames(cards.flatMap(correspondents)).filter(name=>senderKey(name)!=='unknown');
}

export function joinedNames(names: string[]) {
  if (names.length < 2) return names[0] ?? '';
  return names.slice(0, -1).join(', ') + ' & ' + names[names.length - 1];
}

export function person(card: Card) {
  return joinedNames(correspondents(card));
}

export function cardByline(card:Card){
  const recipient=card.sent&&person(card);
  if(recipient)return 'To '+recipient;
  const from=joinedNames(senderNames(card));
  return from?'From '+from:'';
}

export function normalizeSenders(card: Card) {
  const [sender='', ...additionalSenders] = senderNames(card);
  return {sender, additionalSenders};
}

export function greeting(card: Card) {
  const names=joinedNames(senderNames(card));
  return names?'Dear '+names+',':'Hello,';
}

// Refresh a generated salutation after editing the senders. Never change a
// handwritten introduction or anything in the body of the user's draft.
export function updatedDraft(previous: Card, next: Card) {
  const old = greeting(previous);
  return previous.draft?.startsWith(old + '\n')
    ? greeting(next) + previous.draft.slice(old.length)
    : previous.draft;
}

// Retain notes by full sender name, not row number. Removing or reordering
// a sender must never move private correspondence to someone else.
const senderKey=(name:string)=>name.normalize('NFC').trim().replace(/\s+/g,' ').toLowerCase();
export const individual=(card:Card)=>card.thankMode==='individual'&&senderNames(card).length>0;
export function activeNotes(card:Card){
  const stored=new Map(card.individualNotes?.map(note=>[senderKey(note.name),note]));
  return senderNames(card).map(name=>{
    const note=stored.get(senderKey(name));
    const greeting=note?'Dear '+note.name+',\n':'';
    const draft=note?.draft?.startsWith(greeting)?'Dear '+name+',\n'+note.draft.slice(greeting.length):note?.draft;
    return {name,sent:!!note?.sent,draft,thankReminder:note?.thankReminder};
  });
}
export function statusFor(card:Card):Card{
  if(!individual(card))return card;
  return {...card,thanked:activeNotes(card).every(note=>note.sent)};
}
export function noteMode(card:Card,split:boolean):Card{
  if(split===individual(card))return card;
  return split?statusFor({...card,thankMode:'individual',sharedThanked:card.thanked}):
    {...card,thankMode:'shared',thanked:!!card.sharedThanked};
}
export function editNote(card:Card,name:string,change:{sent?:boolean;draft?:string;thankReminder?:ThankReminder}):Card{
  const current=activeNotes(card).find(note=>senderKey(note.name)===senderKey(name));
  if(!current)return card;
  const rest=card.individualNotes?.filter(note=>senderKey(note.name)!==senderKey(name))??[];
  return statusFor({...card,individualNotes:[...rest,{...current,...change}]});
}
export function changeSenders(card:Card,sender:string,additionalSenders:string[]):Card{
  const next={...card,sender,additionalSenders};
  const before=senderNames(card);
  const added=senderNames(next).some(name=>!before.some(previous=>senderKey(previous)===senderKey(name)));
  if(added){
    // When a single sender becomes a group, keep the original recipient's
    // existing work available in individual mode. A newcomer starts unsent.
    if(!individual(card)&&before.length===1&&card.sender.trim()&&senderNames(next).length>1&&
      (card.thanked||card.draft!==undefined)&&!card.individualNotes?.some(n=>senderKey(n.name)===senderKey(before[0]))){
      next.individualNotes=[...(card.individualNotes??[]),{name:before[0],sent:card.thanked,draft:card.draft}];
    }
    if(individual(card))next.sharedThanked=false;
    else next.thanked=false;
  }
  return statusFor(next);
}
export function progress(card:Card){
  const notes=activeNotes(card);
  return notes.filter(note=>note.sent).length+' of '+notes.length+' thank-yous sent';
}
export const outstanding=(card:Card)=>!card.thank||card.sent?0:individual(card)?
  activeNotes(card).filter(note=>!note.sent).length:Number(!card.thanked);

// Persist only the note fields and names needed to associate them with the
// right card. Never copy full photos or unrelated card data into the catalog.
export function thankRecord(card:Card){
  const {sender,additionalSenders,sent,thank,thanked,thankMode,sharedThanked,individualNotes,draft,gift,reminder,thankReminder}=card;
  return {title:card.title,date:card.date,favorite:card.favorite,album:card.album,albums:card.albums,
    occasion:card.occasion,event:card.event,recipient:card.recipient,recipientChildId:card.recipientChildId,
    relationship:card.relationship,tags:card.tags,memory:card.memory,
    sender,additionalSenders:additionalSenders??[],sent,thank,thanked,thankMode:thankMode??'shared',
    sharedThanked:!!sharedThanked,individualNotes:individualNotes??[],draft,gift,reminder,thankReminder};
}
export type ThankRecord=ReturnType<typeof thankRecord>;

// Empty dates keep the opaque identity for cancellation and rescheduling.
// Inactive modes and temporarily removed senders are deliberately included.
export function allReminderIds(card:Card){
  return [card.thankReminder,...(card.individualNotes??[]).map(n=>n.thankReminder)]
    .flatMap(r=>r?.id?[r.id]:[]);
}
export function activeReminders(card:Card):Array<ThankReminder&{name:string}>{
  if(!card.thank||card.sent||card.format==='artwork')return [];
  const notes=individual(card)?activeNotes(card):[
    {name:person(card),sent:card.thanked,thankReminder:card.thankReminder}
  ];
  return notes.flatMap(({name,sent,thankReminder:r})=>{
    if(sent||!r?.id||!/^\d{4}-\d{2}-\d{2}$/.test(r.date))return [];
    const day=new Date(r.date+'T00:00:00Z');
    if(!Number.isFinite(day.getTime())||day.toISOString().slice(0,10)!==r.date)return [];
    return [{id:r.id,date:r.date,name,...(r.laterAt?{laterAt:r.laterAt}:{})}];
  });
}
export function markReminder(card:Card,id:string):Card{
  const match=activeReminders(card).find(r=>r.id===id);
  if(!match)return card;
  return individual(card)?editNote(card,match.name,{sent:true}):{...card,thanked:true};
}
export function setReminderDate(card:Card,name:string|undefined,date:string,uuid:()=>string,laterAt?:number):Card{
  const old=name===undefined?card.thankReminder:activeNotes(card).find(n=>n.name===name)?.thankReminder;
  if(!old&&!date)return card;
  // Clearing and reselecting even the same day starts a fresh reminder.
  // Keep the previous id on a cleared record so a saved clear cancels it.
  const thankReminder={id:old&&(!date||old.date)?old.id:uuid(),date,...(date&&laterAt?{laterAt}:{})};
  return name===undefined?{...card,thankReminder}:editNote(card,name,{thankReminder});
}
