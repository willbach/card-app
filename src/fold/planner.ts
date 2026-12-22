export type Recipient = {
  name: string;
  address: string;
  month: string;
  day: string;
  lead: number;
  notes: string;
};

export type Membership = {
  id:string;
  list:string;
  sent:string;
  reminderDate?:string;
  later?:{at:number;stamp:string};
};
export type Entry = {
  person: Recipient;
  // A birthday is marked for one occurrence. All other lists have independent statuses.
  memberships: Membership[];
};

export const birthdays = 'Birthdays';
export const christmas = (year: number) => 'Christmas ' + year;
export const keyFor = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();
export const blank = (name = ''): Recipient => ({name, address:'', month:'', day:'', lead:14, notes:''});

export function recipientChoices(names:string[],entries:Entry[],list:string){
  const taken=new Set(entries.filter(e=>e.memberships.some(m=>m.list===list)).map(e=>keyFor(e.person.name)));
  const people=names.filter(name=>!taken.has(keyFor(name))&&!['unknown','me'].includes(keyFor(name)));
  const known=new Set(people.map(keyFor));
  const others=entries.map(e=>e.person.name).filter(name=>!taken.has(keyFor(name))&&!known.has(keyFor(name)));
  return {people,others};
}

// The prospective list counts too when adding an existing recipient elsewhere.
export function sharedAddressChange(existing:Entry|undefined, list:string, proposed:string) {
  const before=existing?.person.address.trim();
  const after=proposed.trim();
  if(!existing||!before||before===after)return;
  const lists=[...new Set([...existing.memberships.map(m=>m.list),list])];
  if(lists.length>1)return {name:existing.person.name,before,after,lists};
}

export function validBirthday({month,day}: Recipient) {
  const d = new Date(2000, +month - 1, +day);
  return /^\d{1,2}$/.test(month) && /^\d{1,2}$/.test(day)
    && d.getMonth() === +month - 1 && d.getDate() === +day;
}

export function localDay(value: string) {
  if (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(value)) return;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear()===year && date.getMonth()===month-1 && date.getDate()===day) return date;
}

function statusFor(due: Date, today: Date) {
  const start = new Date(today.getFullYear(),today.getMonth(),today.getDate());
  const day=new Date(due.getFullYear(),due.getMonth(),due.getDate());
  return day < start ? 'Overdue' : +day === +start ? 'Due today' : 'Upcoming';
}

export function calendarEvent(name:string, list:string, due:Date,time='09:00') {
  const title = list===birthdays ? 'Send a birthday card to '+name : 'Send a card to '+name+' · '+list;
  const startDate = localTime(due,time);
  return {title,startDate,endDate:new Date(+startDate+15*60000)};
}

// Calendar arithmetic avoids DST and UTC day shifts. In common years use
// February 28 for leap birthdays, while keeping the entered date untouched.
export function reminder(person: Recipient, today: Date) {
  if (!validBirthday(person)) return;
  const month = +person.month - 1;
  const occurrence = (year: number) =>
    new Date(year, month, Math.min(+person.day, new Date(year, month + 1, 0).getDate()));
  const year = today.getFullYear();
  const start = new Date(year, today.getMonth(), today.getDate());
  const birthday = occurrence(year) < start ? occurrence(year + 1) : occurrence(year);
  const due = new Date(birthday);
  due.setDate(due.getDate() - person.lead);
  return {
    birthday, due,
    stamp: [birthday.getFullYear(), month + 1, +person.day].join('-'),
    status: statusFor(due, today),
  };
}

export function members(entries: Entry[], list: string, today: Date, time?:string) {
  return entries.flatMap(entry => {
    const membership = entry.memberships.find(m=>m.list===list);
    if (!membership) return [];
    const due = localDay(membership.reminderDate ?? '');
    let alert = list === birthdays ? reminder(entry.person,today) :
      due ? {due, status:statusFor(due,today), stamp:'sent', birthday:undefined} : undefined;
    if(membership.later&&alert?.birthday&&membership.later.stamp!==alert.stamp&&+alert.due>+today){
      // A snooze can cross the birthday. Keep the prior occurrence visible
      // until acted on or until the next birthday reminder falls due.
      const year=Number(membership.later.stamp.split('-')[0]);
      const prior=reminder(entry.person,new Date(year,0,1));
      if(prior&&year===alert.birthday.getFullYear()-1&&prior.stamp===membership.later.stamp&&membership.later.at>=+prior.birthday)alert=prior;
    }
    const stamp = alert?.stamp ?? 'sent';
    const later=membership.later?.stamp===stamp?membership.later.at:undefined;
    const when=later?new Date(later):time&&alert?localTime(alert.due,time):alert?.due;
    const status=when&&+when>+today?'Upcoming':when?statusFor(when,today):undefined;
    const current=alert&&when&&status?{...alert,due:when,status}:undefined;
    return [{entry,membership,alert:current,stamp,done:membership.sent===stamp,later}];
  }).sort((a,b) => Number(a.done)-Number(b.done) ||
    (a.alert?.due.getTime()??Infinity)-(b.alert?.due.getTime()??Infinity) ||
    a.entry.person.name.localeCompare(b.entry.person.name));
}

export function parseTime(time:string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time.split(':').map(Number) : undefined;
}
export function localTime(day:Date, time:string){
  const [hour,minute]=parseTime(time)??[9,0];
  const next=new Date(day);
  next.setHours(hour,minute,0,0);
  return next;
}
export function postpone(today:Date, days:number, time:string){
  const next=new Date(today);
  if(!days){
    next.setHours(23,59,0,0);
    next.setTime(Math.min(+next,+today+2*3600000));
  }
  else {
    next.setDate(next.getDate()+days);
    return localTime(next,time);
  }
  return next;
}
export type Plan={entries:Entry[];custom:string[];defaults:[string,string][];time:string;enabled:boolean};


// Explicit allowlist for authenticated sync. The session's addresses, messages,
// notes, cards and images must never enter the server reminder record.
export function reminderSnapshot(plan:Plan) {
  const entries=plan.entries.flatMap(({person,memberships})=>{
    const active=memberships.map(
      ({id,list,sent,reminderDate,later})=>({id,list,sent,reminderDate,later}));
    if(!active.length)return [];
    const {name,month,day,lead}=person;
    return [{person:active.some(m=>m.list===birthdays)?{name,month,day,lead}:{name},memberships:active}];
  });
  return JSON.stringify({entries,custom:plan.custom,time:plan.time,enabled:plan.enabled,defaults:plan.defaults});
}
export function restoreSnapshot(value:string):Plan {
  const plan=JSON.parse(value) as Plan;
  return {...plan,entries:plan.entries.map(e=>({...e,person:{...blank(),...e.person}}))};
}

