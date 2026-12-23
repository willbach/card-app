import { z } from 'zod';

const label = z.string().trim().min(1).max(160);
const date = z.string().regex(/^[1-9]\d{3}-\d{2}-\d{2}$/).refine(
  v => Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v,
);
const optionalDate = z.union([date,z.literal('')]);
const stamp = z.string().regex(/^(sent|\d{4}-\d{1,2}-\d{1,2})$/);
const person = z.object({
  name: label, month:z.string().regex(/^\d{0,2}$/).optional(), day:z.string().regex(/^\d{0,2}$/).optional(),
  lead:z.number().int().min(0).max(365).optional(),
}).strict().refine(p => {
  if (!p.month && !p.day) return true;
  if (!p.month || !p.day) return false;
  const d = new Date(Date.UTC(2000,+p.month-1,+p.day));
  return d.getUTCMonth() === +p.month-1 && d.getUTCDate() === +p.day;
});
const membership = z.object({
  id:label, list:label, sent:z.union([stamp,z.literal('')]),
  reminderDate:optionalDate.optional(),
  later:z.object({at:z.number().int().positive().max(253402300799999),stamp}).strict().optional(),
}).strict();
const thankYou=z.object({
  id:z.string().uuid(),
  reminderDate:date,
  later:z.object({at:z.number().int().positive().max(253402300799999),stamp:z.literal('sent')}).strict().optional(),
}).strict();
export const planSchema = z.object({
  version:z.number().int().nonnegative().safe(),
  zone:z.string().min(1).max(80).refine(zone => {
    try { new Intl.DateTimeFormat('en',{timeZone:zone}); return true; } catch { return false; }
  }),
  enabled:z.boolean(), time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  entries:z.array(z.object({person,memberships:z.array(membership).max(100)}).strict()).max(1000),
  defaults:z.array(z.tuple([label,optionalDate])).max(200),
  thanks:z.array(thankYou).max(1000).optional(),
  custom:z.array(label).max(200).default([]),
}).strict().refine(plan => {
  const ids = plan.entries.flatMap(row => row.memberships.map(m => m.id));
  const notes=plan.thanks??[];
  return ids.length<=1000 && new Set([...ids,...notes.map(n=>n.id)]).size===ids.length+notes.length;
});
export type Plan = z.infer<typeof planSchema>;

const day = 86400000;
// Civil days are represented on a UTC calendar for arithmetic. Convert wall
// times only at the boundary, using the earlier instant in an autumn overlap
// and advancing by the missing hour in a spring gap, as JS Date does on-device.
function calendar(zone:string) {
  const format = new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'2-digit',
    day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function local(t:number) {
    const parts = Object.fromEntries(format.formatToParts(t).map(p=>[p.type,+p.value]));
    return Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);
  }
  const cache = new Map<number,number>();
  function instant(wall:number):number {
    if (cache.has(wall)) return cache.get(wall)!;
    const before = wall-day, after = wall+day;
    const a=wall-(local(before)-before), b=wall-(local(after)-after);
    const early=Math.min(a,b);
    const result=a===b || local(early)===wall ? early : Math.max(a,b);
    cache.set(wall,result);
    return result;
  }
  return {local,instant};
}

export function project(plan:Plan,now:number) {
  const events:{id:string;stamp:string;at:number}[]=[];
  if (!plan.enabled) return {events,rollover:null};
  const {local,instant}=calendar(plan.zone);
  const today=Math.floor(local(now)/day)*day;
  const [hh,mm]=plan.time.split(':').map(Number), clock=(60*hh+mm)*60000;
  let rollover=Infinity;
  for (const {person:p,memberships} of plan.entries) {
    for (const m of memberships) {
      let stamp='sent',due:number;
      if (m.list==='Birthdays') {
        if (!p.month || !p.day) continue;
        const month=+p.month, date=+p.day, lead=(p.lead??14)*day;
        const occurrence=(year:number)=>Date.UTC(year,month-1,Math.min(date,new Date(Date.UTC(year,month,0)).getUTCDate()));
        let year=new Date(today).getUTCFullYear();
        if (occurrence(year)<today) year++;
        stamp=[year,month,date].join('-');
        due=occurrence(year)-lead;
        rollover=Math.min(rollover,instant(occurrence(year)+day));
        // A snooze can cross the birthday. Keep the prior occurrence until
        // the next lead starts, then switch to the new birthday automatically.
        const prev=[year-1,month,date].join('-');
        if (m.later?.stamp===prev && due>today && m.later.at>=instant(occurrence(year-1))) {
          stamp=prev;
          rollover=Math.min(rollover,instant(due));
        }
      } else {
        if (!m.reminderDate) continue;
        due=Date.parse(m.reminderDate);
      }
      if (m.sent!==stamp) events.push({id:m.id,stamp,at:m.later?.stamp===stamp?m.later.at:instant(due+clock)});
    }
  }
  // The internal stamp separates one-off thank-you work from ordinary
  // sending-list reminders in the existing queue and its uniqueness index.
  for(const note of plan.thanks??[]){
    events.push({id:note.id,stamp:'thanks',at:note.later?.at??instant(Date.parse(note.reminderDate)+clock)});
  }
  return {events,rollover:Number.isFinite(rollover)?rollover:null};
}
