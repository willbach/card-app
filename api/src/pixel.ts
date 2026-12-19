// Separate entrypoint for a single enrolled Android installation.
// No web frontend, public image routes, Clerk account or push service.
import { Hono } from 'hono';
import { Buffer } from 'node:buffer';
import { createHash, verify } from 'node:crypto';
import type { Env, Variables } from './types/env';
import benchmarks,{ cleanBenchmarks } from './routes/benchmarks';
import drafts,{ cleanDrafts } from './routes/drafts';

type PixelEnv = Env & { DEVICE_FINGERPRINT?: string };
const app = new Hono<{Bindings:PixelEnv;Variables:Variables}>();
const sha = (data:Uint8Array) => createHash('sha256').update(data).digest('hex');
const windowSeconds = 300;

app.use('*', async (c,next) => {
  c.header('Cache-Control','private, no-store');
  const deny = () => c.json({error:'Device authentication required'},401);
  const enrolled = c.env.DEVICE_FINGERPRINT;
  if (!enrolled || !/^[0-9a-f]{64}$/.test(enrolled)) return deny();
  const header = (name:string) => c.req.header('X-Device-'+name) ?? '';
  const stamp = header('Timestamp'), nonce = header('Nonce');
  const now = Math.floor(Date.now()/1000);
  if (!/^\d{10}$/.test(stamp) || Math.abs(+stamp-now)>windowSeconds ||
      !/^[0-9a-f]{32}$/.test(nonce)) return deny();
  const publicKey = header('Public-Key'), signature = header('Signature');
  if (publicKey.length>180 || signature.length>128) return deny();
  const key = Buffer.from(publicKey,'base64');
  if (sha(key)!==enrolled) return deny();
  const {pathname,search} = new URL(c.req.url);
  const bytes = Number(c.req.header('content-length') ?? '0');
  if (c.req.method==='PUT') {
    if (!Number.isSafeInteger(bytes) || bytes<=0 || c.req.header('transfer-encoding'))
      return c.json({error:'Content-Length required'},411);
    if (bytes>(pathname.includes('/images/')?32:2)*1024*1024)
      return c.json({error:'Upload too large'},413);
  } else {
    // Android DELETE may carry a non-null stream with no bytes.
    // Reject the first nonempty chunk without buffering unsolicited data.
    if (bytes) return deny();
    if (c.req.raw.body) {
      const reader = c.req.raw.body.getReader();
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        if (value.byteLength) return deny();
      }
    }
  }
  const body = bytes ? new Uint8Array(await c.req.arrayBuffer()) : new Uint8Array();
  if (body.length!==bytes) return deny();
  const statement = [c.req.method,pathname+search,stamp,sha(body),nonce].join('\n');
  try {
    if (!verify('sha256',Buffer.from(statement),{key,format:'der',type:'spki'},Buffer.from(signature,'base64')))
      return deny();
  } catch { return deny(); }
  // Reject duplicate requests even across Worker instances.
  const used = await c.env.DB.prepare('INSERT OR IGNORE INTO request_nonces VALUES(?,?)')
    .bind(nonce,+stamp+windowSeconds).run();
  if (!used.meta.changes) return deny();
  c.set('userId',enrolled);
  await next();
});

app.route('/api/drafts',drafts);
app.route('/api/benchmarks',benchmarks);
app.onError(caught => new Response('Request failed',{status:500,headers:{'Cache-Control':'no-store'}}));

export default {
  fetch: app.fetch,
  async scheduled(_event:ScheduledController, env:PixelEnv) {
    await Promise.all([
      cleanDrafts(env),
      cleanBenchmarks(env),
      env.DB.prepare('DELETE FROM request_nonces WHERE expires<?').bind(Math.floor(Date.now()/1000)).run(),
    ]);
  }
};
