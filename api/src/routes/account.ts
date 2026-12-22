import {Hono} from 'hono';
import type {Env,Variables} from '../types/env';
import {getUserId,requireAuth} from '../middleware/auth';

const account=new Hono<{Bindings:Env;Variables:Variables}>();

// Block writes immediately. The scheduled job retries partial external deletions.
account.delete('/',requireAuth,async c=>{
  const id=getUserId(c);
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT OR IGNORE INTO account_deletion(user_id,requested_at) VALUES (?,?)').bind(id,Date.now()),
    c.env.DB.prepare('DELETE FROM reminder_devices WHERE user_id=?').bind(id),
    c.env.DB.prepare('DELETE FROM reminder_plans WHERE user_id=?').bind(id)
  ]);
  return c.json({accepted:true},202);
});

export async function eraseAccounts(env:Env,now=Date.now()){
  const db=env.DB;
  const {results}=await db.prepare('SELECT user_id FROM account_deletion WHERE next_attempt<=? ORDER BY next_attempt LIMIT 5')
    .bind(now).all<{user_id:string}>();
  for(const {user_id:id} of results){
    try{
      await db.prepare('UPDATE account_deletion SET next_attempt=? WHERE user_id=?').bind(now+60000,id).run();
      const response=await fetch('https://api.clerk.com/v1/users/'+encodeURIComponent(id),{
        method:'DELETE',headers:{Authorization:'Bearer '+env.CLERK_SECRET_KEY}
      });
      if(!response.ok && response.status!==404)throw Error('Clerk deletion failed');
      const objects=await env.IMAGES.list({prefix:'images/'+id+'/',limit:500});
      if(objects.objects.length)await env.IMAGES.delete(objects.objects.map(o=>o.key));
      if(objects.truncated)continue;
      const owner=env.ENVIRONMENT+':'+id;
      await db.batch([
        db.prepare('INSERT OR IGNORE INTO scan_cleanup SELECT manifest,0 FROM scan_drafts WHERE owner=? AND manifest IS NOT NULL').bind(owner),
        db.prepare('DELETE FROM scan_drafts WHERE owner=?').bind(owner),
        ...['cards','albums','events','tags','promotion_redemptions','onboarding_v1','reminder_devices','reminder_plans'].map(table=>
          db.prepare('DELETE FROM '+table+' WHERE user_id=?').bind(id)),
        // Retain the block while previously issued session tokens expire.
        db.prepare('DELETE FROM account_deletion WHERE user_id=? AND requested_at<=?').bind(id,now-300000)
      ]);
    }catch{console.warn('Account removal pending retry');}
  }
}
export default account;
