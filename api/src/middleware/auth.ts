import { Context, MiddlewareHandler } from 'hono';
import { verifyToken } from '@clerk/backend';
import { Env, Variables } from '../types/env';

// Middleware to verify Clerk JWT and set user context
export const authMiddleware: MiddlewareHandler<{ Bindings: Env; Variables: Variables }> = async (c, next) => {
  const authHeader = c.req.header('Authorization');

  if (!authHeader?.startsWith('Bearer ')) {
    c.set('userId', null);
    return next();
  }

  const token = authHeader.substring(7);

  try {
    const payload = await verifyToken(token, {
      secretKey: c.env.CLERK_SECRET_KEY,
    });

    if (!payload?.sub) {
      c.set('userId', null);
      return next();
    }

    c.set('userId', payload.sub);
    if (!payload.act && typeof payload.sid === 'string') c.set('sessionId', payload.sid);
  } catch {
    // Never log tokens or authentication error payloads.
    c.set('userId', null);
  }

  return next();
};

// Middleware that requires authentication
export const requireAuth: MiddlewareHandler<{ Bindings: Env; Variables: Variables }> = async (c, next) => {
  const userId = c.get('userId');

  if (!userId) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  return next();
};

// Helper to get the current user ID (throws if not authenticated)
export function getUserId(c: Context<{ Bindings: Env; Variables: Variables }>): string {
  const userId = c.get('userId');
  if (!userId) {
    throw new Error('Not authenticated');
  }
  return userId;
}
