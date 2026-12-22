import {createHmac} from 'node:crypto';
import {authorized} from './admin';
import {Hono} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {requireAuth,getUserId} from '../middleware/auth';
import type {Env,Variables} from '../types/env';

const app=new Hono<{Bindings:Env;Variables:Variables}>();
app.use('*',bodyLimit({maxSize:256}));
app.use('*',async(c,next)=>{
  await next();
  c.header('Cache-Control','no-store');
});

app.get('/',requireAuth,async c=>{
  const grant=await c.env.DB.prepare(`SELECT expires_at FROM promotion_redemptions
    WHERE user_id=? AND offer='free' AND (expires_at IS NULL OR expires_at>?)`)
    .bind(getUserId(c),Date.now()).first<{expires_at:number|null}>();
  return c.json({free:!!grant,expiresAt:grant?.expires_at??null});
});

app.use('/redeem',requireAuth);
app.post('/:action',async c=>{
  const action=c.req.param('action');
  if(action!=='check'&&action!=='redeem')return c.notFound();
  const limiter=c.env.PROMO_LIMIT;
  if(!limiter&&c.env.ENVIRONMENT==='production')return c.body(null,503);
  if(limiter&&!(await limiter.limit({key:c.req.header('CF-Connecting-IP')||'unknown'})).success)
    return c.body(null,429);
  const body=await c.req.json().catch(()=>null);
  const code=typeof body?.code==='string'?body.code.trim():'';
  if(!/^\d{6}$/.test(code))return c.body(null,400);
  const digest=createHmac('sha256',c.env.PROMO_KEY).update(code).digest('hex');
  const db=c.env.DB;
  const row=await db.prepare('SELECT offer FROM promotion_codes WHERE enabled=1 AND digest=?')
    .bind(digest).first<{offer:string}>();
  if(!row||row.offer==='free'&&body.preview!==true)return c.body(null,404);
  if(action==='check')return c.json(row);
  const user=getUserId(c);
  // A client flag cannot authorize a production grant. Only verified testers
  // on the administrator list may redeem a development free code.
  if(row.offer==='free'&&c.env.ENVIRONMENT==='production'){
    const sessionId=c.get('sessionId');
    if(!sessionId||!await authorized(c.env,{userId:user,sessionId}))return c.body(null,403);
  }
  const now=Date.now();
  const grant=await db.prepare(`INSERT INTO promotion_redemptions(user_id,offer,digest,redeemed_at,expires_at)
    SELECT ?,offer,digest,?,?+duration_days*86400000 FROM promotion_codes
    WHERE digest=? AND enabled=1 AND NOT EXISTS (SELECT 1 FROM account_deletion WHERE user_id=?)
    ON CONFLICT(user_id,offer) DO UPDATE SET digest=promotion_redemptions.digest
    WHERE promotion_redemptions.expires_at IS NULL OR promotion_redemptions.expires_at>?
    RETURNING offer`).bind(user,now,now,digest,user,now).first();
  return grant?c.json(grant):c.body(null,404);
});
export default app;
