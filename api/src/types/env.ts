import { DrizzleD1Database } from 'drizzle-orm/d1';
import * as schema from '../db/schema';

export interface Env {
  // D1 Database
  DB: D1Database;

  // R2 Bucket for card images
  IMAGES: R2Bucket;
  DRAFTS: R2Bucket;

  // Environment variables
  ENVIRONMENT: string;

  // Secrets
  CLERK_SECRET_KEY: string;
  EXPO_ACCESS_TOKEN?: string;
  PROMO_KEY:string;
  PROMO_LIMIT?:{limit:(options:{key:string})=>Promise<{success:boolean}>};
  ADMIN_EMAILS?: string;
  ADMIN_RECHECK_SECRET?: string;

  // R2 public URL for direct image access
  R2_PUBLIC_URL?: string;
}

export interface Variables {
  db: DrizzleD1Database<typeof schema>;
  userId: string | null;
  sessionId?: string;
}
