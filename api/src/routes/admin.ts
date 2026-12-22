import {Buffer} from 'node:buffer';import {createClerkClient} from '@clerk/backend';
import {Hono} from 'hono';
import {bodyLimit} from 'hono/body-limit';
import {timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import {authMiddleware,requireAuth} from '../middleware/auth';
import type {Env,Variables} from '../types/env';
import {approvalPage} from '../lib/adminApproval';

const app=new Hono<{Bindings:Env;Variables:Variables}>();
const identity=z.object({
  userId:z.string().regex(/^user_[A-Za-z0-9_-]{1,128}$/),
  sessionId:z.string().regex(/^sess_[A-Za-z0-9_-]{1,128}$/)
}).strict();

// Session and account data must come from the same authoritative Clerk
// instance, even when the caller holds an otherwise valid unexpired token.
export async function authorized(env:Env,{userId,sessionId}:z.infer<typeof identity>) {
  const allow=new Set((env.ADMIN_EMAILS??'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean));
  if(!allow.size||!env.CLERK_SECRET_KEY)return false;
  const clerk=createClerkClient({secretKey:env.CLERK_SECRET_KEY});
  const [user,session]=await Promise.all([clerk.users.getUser(userId),clerk.sessions.getSession(sessionId)]);
  if(session.id!==sessionId||session.userId!==userId||session.actor||session.status!=='active'||
    !(session.expireAt>Date.now())||!(session.abandonAt>Date.now()))return false;
  if(user.id!==userId||user.banned||user.locked||!user.primaryEmailAddressId)return false;
  const primary=user.emailAddresses.find(e=>e.id===user.primaryEmailAddressId);
  return primary?.verification?.status==='verified'&&allow.has(primary.emailAddress.trim().toLowerCase());
}

app.use('*',async(c,next)=>{
  c.header('Cache-Control','private, no-store');
  c.header('Referrer-Policy','no-referrer');
  c.header('X-Content-Type-Options','nosniff');
  await next();
});

app.get('/admin/onboarding',authMiddleware,requireAuth,async c=>{
  const account=identity.safeParse({userId:c.get('userId'),sessionId:c.get('sessionId')});
  if(!account.success || !await authorized(c.env,account.data))return c.body(null,403);
  const {results}=await c.env.DB.prepare(`WITH groups(variant) AS (VALUES ('A'),('B'))
    SELECT variant, count(exposure_id) AS starts, count(signup_at) AS signups,
      count(user_id)-count(signup_at) AS returning_users,
      round(100.0*count(signup_at)/nullif(count(exposure_id),0),2) AS signup_percent
    FROM groups LEFT JOIN onboarding_v1 USING(variant) GROUP BY variant ORDER BY variant`).all();
  return c.json({results});
});

app.get('/admin',authMiddleware,requireAuth,async c=>{
  const account=identity.safeParse({userId:c.get('userId'),sessionId:c.get('sessionId')});
  if(!account.success)return c.json({admin:false});
  try{
    if(await authorized(c.env,account.data))return c.json({admin:true,...account.data});
    return c.json({admin:false});
  }catch{return c.json({admin:false},503);}
});

app.post('/recheck',bodyLimit({maxSize:1024}),async c=>{
  // A service binding alone does not hide a fetch endpoint on the public
  // hostname. This dedicated, random credential grants only a boolean check.
  const key=c.env.ADMIN_RECHECK_SECRET;
  const header=c.req.header('Authorization')??'';
  if(!key||!/^[a-f0-9]{64}$/.test(key)||!/^Bearer [a-f0-9]{64}$/.test(header)||
    !timingSafeEqual(Buffer.from(header.slice(7)),Buffer.from(key)))return c.json({admin:false},401);
  const account=identity.safeParse(await c.req.json().catch(()=>null));
  if(!account.success)return c.json({admin:false},400);
  try{return c.json({admin:await authorized(c.env,account.data)});}
  catch{return c.json({admin:false},503);}
});

app.get('/link',c=>{
  const nonce=crypto.randomUUID().replace(/-/g,'');
  const clerk='https://clerk.card-keeper.justinetien.com';
  c.header('Content-Security-Policy',[
    "default-src 'none'", "frame-ancestors 'none'", "base-uri 'none'",
    "form-action 'self' "+clerk,
    "script-src 'nonce-"+nonce+"' "+clerk+" https://challenges.cloudflare.com",
    "connect-src 'self' "+clerk+" https://foldkeep-pixel-preview.william-galebach.workers.dev",
    "img-src 'self' data: https://img.clerk.com "+clerk,
    "frame-src "+clerk+" https://challenges.cloudflare.com",
    "style-src 'unsafe-inline'", "worker-src blob:"
  ].join('; '));
  c.header('X-Frame-Options','DENY');
  return c.html(approvalPage(nonce));
});

export default app;
