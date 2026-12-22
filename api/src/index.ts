import promotions from './routes/promotions';
import account,{eraseAccounts} from './routes/account';
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { prettyJSON } from 'hono/pretty-json';
import { secureHeaders } from 'hono/secure-headers';

import { Env, Variables } from './types/env';
import { createDb } from './lib/db';
import { authMiddleware } from './middleware/auth';

// Routes
import onboarding from './routes/onboarding';
import admin from './routes/admin';
import cardsRoutes from './routes/cards';
import cardImagesRoutes from './routes/cardImages';
import tagsRoutes from './routes/tags';
import albumsRoutes from './routes/albums';
import eventsRoutes from './routes/events';
import drafts,{cleanDrafts} from './routes/drafts';
import reminders from './routes/reminders';
import { runReminders } from './lib/reminderPush';
import uploadsRoutes from './routes/uploads';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Global middleware
app.use('*', logger());
app.use('*', prettyJSON());
app.use('*', secureHeaders());

// CORS configuration
app.use('*', cors({
  origin: (origin,c) => {
    if(origin==='https://card-keeper.justinetien.com')return origin;
    if(c.env.ENVIRONMENT==='development' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))return origin;
    return null;
  },
  allowMethods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  exposeHeaders: ['Content-Length'],
  maxAge: 86400,
  credentials: true,
}));

// Database middleware
app.use('*', async (c, next) => {
  const db = createDb(c.env.DB);
  c.set('db', db);
  return next();
});

// The browser link is public. Rechecks use a service credential, never a
// Clerk JWT. The status route verifies a Clerk session in its own router.
app.route('/api/me',admin);

// Auth middleware on /api/* routes
app.use('/api/*', authMiddleware);

// Health check
app.get('/health', (c) => {
  return c.json({
    name: 'Card Keeper API',
    version: '1.0.0',
    status: 'healthy',
    environment: c.env.ENVIRONMENT,
  });
});

app.get('/api/health', (c) => {
  return c.json({
    name: 'Card Keeper API',
    version: '1.0.0',
    status: 'healthy',
    environment: c.env.ENVIRONMENT,
  });
});

app.use('/api/*',async(c,next)=>{
  const id=c.get('userId');
  if(id && await c.env.DB.prepare('SELECT 1 FROM account_deletion WHERE user_id=?').bind(id).first())
    return c.json({error:'Account deletion in progress'},401);
  return next();
});
app.route('/api/onboarding/v1',onboarding);
app.route('/api/promotions',promotions);
app.route('/api/account',account);
// API Routes
app.route('/api/reminders', reminders);
app.route('/api/drafts', drafts);
app.route('/api/cards', cardsRoutes);
app.route('/api/cards', cardImagesRoutes); // /api/cards/:cardId/images
app.route('/api/tags', tagsRoutes);
app.route('/api/albums', albumsRoutes);
app.route('/api/events', eventsRoutes);
app.route('/api/uploads', uploadsRoutes);

// 404 handler
app.notFound((c) => {
  return c.json({ error: 'Not found' }, 404);
});

// Error handler
app.onError((err, c) => {
  const method = c.req.method;
  const path = new URL(c.req.url).pathname;
  const errorMessage = err instanceof Error ? err.message : String(err);
  const stack = err instanceof Error ? err.stack : undefined;

  // Structured logging
  console.error(JSON.stringify({
    level: 'error',
    timestamp: new Date().toISOString(),
    method,
    path,
    error: errorMessage,
    stack,
    environment: c.env.ENVIRONMENT,
  }));

  if (c.env.ENVIRONMENT === 'production') {
    return c.json({ error: 'Internal server error' }, 500);
  }

  if (err instanceof Error) {
    return c.json({ error: err.message, stack: err.stack }, 500);
  }

  return c.json({ error: 'Internal server error' }, 500);
});

export default {
  fetch: app.fetch,
  async scheduled(_event: ScheduledController, env: Env) {
    await Promise.all([runReminders(env),cleanDrafts(env),eraseAccounts(env)]);
  },
};
