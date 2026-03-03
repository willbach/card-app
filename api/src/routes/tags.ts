import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and, like, desc } from 'drizzle-orm';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';
import { tags } from '../db/schema';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Validation schemas
const createTagSchema = z.object({
  name: z.string().min(1).max(50),
  color: z.string().nullable().optional(),
});

const updateTagSchema = z.object({
  name: z.string().min(1).max(50).optional(),
  color: z.string().nullable().optional(),
});

// ---------------------------------------------------------------------------
// GET / - List user tags with optional search
// ---------------------------------------------------------------------------

app.get('/', requireAuth, async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const { search } = c.req.query();

  const conditions = [eq(tags.userId, userId)];

  if (search) {
    conditions.push(like(tags.name, `%${search}%`));
  }

  const tagList = await db.query.tags.findMany({
    where: and(...conditions),
    orderBy: [desc(tags.createdAt)],
  });

  return c.json({ tags: tagList });
});

// ---------------------------------------------------------------------------
// POST / - Create a tag
// ---------------------------------------------------------------------------

app.post('/', requireAuth, zValidator('json', createTagSchema), async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  // Check for duplicate name
  const existing = await db.query.tags.findFirst({
    where: and(eq(tags.userId, userId), eq(tags.name, data.name)),
  });

  if (existing) {
    return c.json({ error: 'Tag with this name already exists' }, 409);
  }

  const tagId = crypto.randomUUID();

  await db.insert(tags).values({
    id: tagId,
    userId,
    name: data.name,
    color: data.color || null,
  });

  const tag = await db.query.tags.findFirst({
    where: eq(tags.id, tagId),
  });

  return c.json(tag, 201);
});

// ---------------------------------------------------------------------------
// PUT /:id - Update a tag
// ---------------------------------------------------------------------------

app.put('/:id', requireAuth, zValidator('json', updateTagSchema), async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const tag = await db.query.tags.findFirst({
    where: and(eq(tags.id, id), eq(tags.userId, userId)),
  });

  if (!tag) {
    return c.json({ error: 'Tag not found' }, 404);
  }

  // Check for duplicate name if changing name
  if (data.name && data.name !== tag.name) {
    const duplicate = await db.query.tags.findFirst({
      where: and(eq(tags.userId, userId), eq(tags.name, data.name)),
    });
    if (duplicate) {
      return c.json({ error: 'Tag with this name already exists' }, 409);
    }
  }

  await db.update(tags)
    .set({
      name: data.name ?? tag.name,
      color: data.color !== undefined ? data.color : tag.color,
    })
    .where(eq(tags.id, id));

  const updated = await db.query.tags.findFirst({
    where: eq(tags.id, id),
  });

  return c.json(updated);
});

// ---------------------------------------------------------------------------
// DELETE /:id - Delete a tag
// ---------------------------------------------------------------------------

app.delete('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const tag = await db.query.tags.findFirst({
    where: and(eq(tags.id, id), eq(tags.userId, userId)),
  });

  if (!tag) {
    return c.json({ error: 'Tag not found' }, 404);
  }

  // Cascades to card_tags
  await db.delete(tags).where(eq(tags.id, id));

  return c.json({ success: true });
});

export default app;
