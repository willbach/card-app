import { Env } from '../types/env';
import { Plan,project } from './reminderPlan';

const minute=60000;
type Task={id:number;token:string;user_id:string;entry_id:string;stamp:string;due_at:number;
  attempts:number;ticket:string;accepted_at:number};
type Report={status:string;id?:string;details?:{error?:string}};
type Sender=typeof fetch;

async function renew(db:D1Database,now:number) {
  const {results}=await db.prepare(`SELECT user_id,version,snapshot FROM reminder_plans
    WHERE rollover_at<=? ORDER BY rollover_at LIMIT 20`).bind(now)
    .all<{user_id:string;version:number;snapshot:string}>();
  if(!results.length)return;
  await db.batch(results.map(p=>{
    const {events,rollover}=project(JSON.parse(p.snapshot) as Plan,now);
    return db.prepare(`UPDATE reminder_plans SET events=?,rollover_at=?
      WHERE user_id=? AND version=? AND rollover_at<=?`)
      .bind(JSON.stringify(events),rollover,p.user_id,p.version,now);
  }));
}

async function expo(env:Env,send:Sender,endpoint:string,payload:unknown) {
  const headers:Record<string,string>={'Content-Type':'application/json','Accept':'application/json'};
  if(env.EXPO_ACCESS_TOKEN)headers.Authorization='Bearer '+env.EXPO_ACCESS_TOKEN;
  return send('https://exp.host/--/api/v2/push/'+endpoint,{
    method:'POST',headers,body:JSON.stringify(payload),signal:AbortSignal.timeout(12000),
  });
}

function outcome(db:D1Database,t:Task,report:Report|undefined,now:number,receipt:boolean) {
  const finish=(state:string)=>db.prepare('UPDATE reminder_push SET state=? WHERE id=?').bind(state,t.id);
  if(report?.details?.error==='DeviceNotRegistered') {
    // Don't unregister a device that has been reassigned in the meantime.
    return db.prepare(`DELETE FROM reminder_devices WHERE token=? AND user_id=?
      AND EXISTS(SELECT 1 FROM reminder_push WHERE id=?)`).bind(t.token,t.user_id,t.id);
  }
  if(report?.status==='ok'){
    if(receipt)return finish('delivered');
    if(report.id)return db.prepare(`UPDATE reminder_push SET state='ticket',ticket=?,accepted_at=?,next_at=? WHERE id=?`)
      .bind(report.id,now,now+15*minute,t.id);
  }
  if(!receipt && report?.details?.error==='MessageRateExceeded' && t.attempts<5){
    // Retry only confirmed rejections, and only while this exact event is active.
    return db.prepare(`UPDATE reminder_push SET next_at=?,state=CASE WHEN EXISTS(
      SELECT 1 FROM reminder_plans p,json_each(p.events) j
      WHERE p.user_id=reminder_push.user_id AND j.value->>'id'=entry_id
      AND j.value->>'at'=due_at AND j.value->>'stamp'=stamp
    ) THEN 'pending' ELSE 'cancelled' END WHERE id=?`).bind(now+minute*2**t.attempts,t.id);
  }
  if(receipt && !report && now-t.accepted_at<23*60*minute)
    return db.prepare('UPDATE reminder_push SET next_at=? WHERE id=?').bind(now+15*minute,t.id);
  return finish(report?.status==='error'?'failed':'unknown');
}

async function receipts(env:Env,now:number,send:Sender){
  const db=env.DB;
  const {results}=await db.prepare(`SELECT * FROM reminder_push WHERE state='ticket'
    AND next_at<=? ORDER BY next_at LIMIT 100`).bind(now).all<Task>();
  if(!results.length)return;
  let reports:Record<string,Report>={};
  try {
    const response=await expo(env,send,'getReceipts',{ids:results.map(t=>t.ticket)});
    if(response.ok) reports=(await response.json<{data:Record<string,Report>}>()).data||{};
  } catch { console.warn('Reminder receipt check unavailable'); }
  await db.batch(results.map(t=>outcome(db,t,reports[t.ticket],now,true)));
}

async function dispatch(env:Env,now:number,send:Sender) {
  const db=env.DB;
  // Atomic claim avoids duplicate sends across overlapping cron invocations.
  // Never send an occurrence waiting for a birthday rollover to be recalculated.
  const {results}=await db.prepare(`UPDATE reminder_push SET state='sending',attempts=attempts+1,next_at=?
    WHERE id IN (SELECT q.id FROM reminder_push q JOIN reminder_plans p ON p.user_id=q.user_id
      WHERE q.state='pending' AND q.next_at<=? AND (p.rollover_at IS NULL OR p.rollover_at>?)
      ORDER BY q.next_at,q.id LIMIT 100) AND state='pending' RETURNING *`)
    .bind(now+15*minute,now,now).all<Task>();
  if(!results.length)return;
  const payload=results.map(t=>{
    const thanks=t.stamp==='thanks';
    return {
      to:t.token,channelId:'foldkeepreminders',categoryId:thanks?'foldkeepthanks':'foldkeepcard',
      title:'Fold & Keep',body:thanks?'A little thank-you is due 💌':'A little reminder to send some love.',
      sound:'default',ttl:3600,
      data:{id:t.entry_id,at:t.due_at,stamp:thanks?'sent':t.stamp,...(thanks?{kind:'thanks'}:{})},
    };
  });
  let reports:Report[]=[];
  try {
    const response=await expo(env,send,'send',payload);
    if(response.ok) reports=(await response.json<{data:Report[]}>()).data||[];
    else if(response.status===429) reports=results.map(()=>({status:'error',details:{error:'MessageRateExceeded'}}));
    else console.warn('Reminder provider HTTP status',response.status);
  } catch { console.warn('Reminder delivery status unknown'); }
  // An HTTP timeout can happen after Expo accepts a push. Do not retry
  // ambiguous outcomes and risk a duplicate. The in-app item stays due.
  await db.batch(results.map((t,i)=>outcome(db,t,reports[i],now,false)));
}

export async function runReminders(env:Env,now=Date.now(),send:Sender=fetch){
  const db=env.DB;
  await renew(db,now);
  await db.prepare(`UPDATE reminder_push SET state='unknown' WHERE state='sending' AND next_at<=?`).bind(now).run();
  await receipts(env,now,send);
  await dispatch(env,now,send);
}
