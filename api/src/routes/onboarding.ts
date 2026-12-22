import {createClerkClient} from '@clerk/backend';
import {Hono} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {z} from 'zod';
import {requireAuth} from '../middleware/auth';
import type {Env,Variables} from '../types/env';

const app=new Hono<{Bindings:Env;Variables:Variables}>();
const exposure=z.object({id:z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)}).strict();
app.use('*',bodyLimit({maxSize:256}));

app.get('/reviews',async c=>{
  const {results}=await c.env.DB.prepare(`
    SELECT quote, author FROM onboarding_reviews
    WHERE approved_at IS NOT NULL
    ORDER BY approved_at DESC, id DESC LIMIT 5
  `).all();
  c.header('Cache-Control','no-store');
  return c.json({reviews:results.length>=3?results:[]});
});

app.post('/shown',async c=>{
  const parsed=exposure.safeParse(await c.req.json().catch(()=>null));
  if(!parsed.success)return c.body(null,400);
  const {id}=parsed.data;
  // Same random UUID bit as the app. A retry can never change the group or time.
  const variant=parseInt(id[0],16)<8?'A':'B';
  await c.env.DB.prepare('INSERT OR IGNORE INTO onboarding_v1(exposure_id,variant,shown_at) VALUES (?,?,?)')
    .bind(id,variant,Date.now()).run();
  return c.body(null,204);
});

app.post('/complete',requireAuth,async c=>{
  const parsed=exposure.safeParse(await c.req.json().catch(()=>null));
  if(!parsed.success)return c.body(null,400);
  const {id}=parsed.data;
  const userId=c.get('userId')!;
  const db=c.env.DB;
  const pending=await db.prepare('SELECT shown_at FROM onboarding_v1 WHERE exposure_id=? AND user_id IS NULL')
    .bind(id).first<{shown_at:number}>();
  if(!pending)return c.body(null,204);
  const user=await createClerkClient({secretKey:c.env.CLERK_SECRET_KEY}).users.getUser(userId);
  if(user.id!==userId || !Number.isFinite(user.createdAt))return c.body(null,503);
  // A returning user closes the exposure without adding a signup. First account
  // per installation and first installation per account win, even on retries.
  await db.prepare(`UPDATE OR IGNORE onboarding_v1 SET user_id=?, signup_at=?
    WHERE exposure_id=? AND user_id IS NULL AND NOT EXISTS
    (SELECT 1 FROM account_deletion WHERE user_id=?)`)
    .bind(userId,user.createdAt>=pending.shown_at?user.createdAt:null,id,userId).run();
  return c.body(null,204);
});
export default app;
