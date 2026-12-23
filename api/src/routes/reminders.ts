import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { getUserId, requireAuth } from '../middleware/auth';
import { Env, Variables } from '../types/env';
import { planSchema, project } from '../lib/reminderPlan';

const app = new Hono<{Bindings:Env;Variables:Variables}>();
app.use('*', requireAuth, bodyLimit({maxSize:512*1024}), async(c,next)=>{
  c.header('Cache-Control','private, no-store');
  await next();
});

app.get('/',async c=>{
  const record=await c.env.DB.prepare('SELECT snapshot FROM reminder_plans WHERE user_id=?')
    .bind(getUserId(c)).first<string>('snapshot');
  return c.json(record ? JSON.parse(record) : null);
});
app.put('/',async c=>{
  const parsed=planSchema.safeParse(await c.req.json().catch(()=>null));
  if(!parsed.success) return c.json({error:'Invalid reminder plan'},400);
  const uid=getUserId(c),version=parsed.data.version;
  const plan={...parsed.data,version:version+1};
  // A pre-thank-you client doesn't know this field. Only an explicit []
  // cancels all thank-yous. The version guard below also protects this read.
  if(version>0&&plan.thanks===undefined){
    const previous=await c.env.DB.prepare('SELECT snapshot FROM reminder_plans WHERE user_id=? AND version=?')
      .bind(uid,version).first<string>('snapshot');
    if(previous){
      const notes=JSON.parse(previous).thanks;
      if(notes?.length){
        plan.thanks=notes;
        if(!planSchema.safeParse(plan).success)return c.json({error:'Invalid reminder plan'},400);
      }
    }
  }
  const {events,rollover}=project(plan,Date.now());
  const args=[JSON.stringify(plan),JSON.stringify(events),rollover,uid];
  // Guard first insert separately. An obsolete client cannot create a missing
  // document or clobber another device's changes with a stale snapshot.
  const result=version===0?
    await c.env.DB.prepare('INSERT OR IGNORE INTO reminder_plans(snapshot,events,rollover_at,user_id,version) VALUES(?,?,?,?,1)').bind(...args).run():
    await c.env.DB.prepare('UPDATE reminder_plans SET snapshot=?,events=?,rollover_at=?,version=version+1 WHERE user_id=? AND version=?').bind(...args,version).run();
  if(!result.meta.changes)return c.json({error:'Reload reminders before editing'},409);
  return c.json(plan);
});
const registration=z.object({token:z.string().regex(/^Expo(?:nent)?PushToken\[[A-Za-z0-9_-]{1,250}\]$/)}).strict();
app.put('/token',async c=>{
  const body=registration.safeParse(await c.req.json().catch(()=>null));
  if(!body.success)return c.json({error:'Invalid Expo token'},400);
  const uid=getUserId(c),db=c.env.DB,{token}=body.data;
  // A device can change accounts. Re-registering the same account preserves
  // its delivery history, while an ownership change cascades the old queue.
  await db.batch([
    db.prepare('DELETE FROM reminder_devices WHERE token=? AND user_id<>?').bind(token,uid),
    db.prepare('INSERT OR IGNORE INTO reminder_devices(token,user_id,registered_at) VALUES(?,?,?)').bind(token,uid,Date.now()),
  ]);
  return c.json({ok:true});
});
app.delete('/token',async c=>{
  const body=registration.safeParse(await c.req.json().catch(()=>null));
  if(!body.success)return c.json({error:'Invalid Expo token'},400);
  await c.env.DB.prepare('DELETE FROM reminder_devices WHERE user_id=? AND token=?').bind(getUserId(c),body.data.token).run();
  return c.json({ok:true});
});
export default app;
