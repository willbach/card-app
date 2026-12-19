import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and, desc, asc, sql, like, or } from 'drizzle-orm';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';
import { cards, cardImages, cardTags, tags } from '../db/schema';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Validation schemas
const createCardSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().nullable().optional(),
  occasion: z.string().nullable().optional(),
  senderName: z.string().nullable().optional(),
  receivedDate: z.string().nullable().optional(),
  isFavorite: z.boolean().optional().default(false),
  isArchived: z.boolean().optional().default(false),
});

const updateCardSchema = z.object({
  title: z.string().min(1).max(200).optional(),
  description: z.string().nullable().optional(),
  occasion: z.string().nullable().optional(),
  senderName: z.string().nullable().optional(),
  receivedDate: z.string().nullable().optional(),
  isFavorite: z.boolean().optional(),
  isArchived: z.boolean().optional(),
});

// ---------------------------------------------------------------------------
// GET / - List cards with filtering, sorting, and pagination
// ---------------------------------------------------------------------------

app.get('/', requireAuth, async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const {
    occasion,
    search,
    favorite,
    archived,
    sort = 'created_at',
    order = 'desc',
    limit = '20',
    offset = '0',
  } = c.req.query();

  // Build conditions
  const conditions = [eq(cards.userId, userId)];

  if (occasion) {
    conditions.push(eq(cards.occasion, occasion));
  }

  if (favorite === 'true') {
    conditions.push(eq(cards.isFavorite, true));
  }

  if (archived === 'true') {
    conditions.push(eq(cards.isArchived, true));
  } else if (archived !== 'all') {
    // By default, exclude archived cards
    conditions.push(eq(cards.isArchived, false));
  }

  if (search) {
    conditions.push(
      or(
        like(cards.title, `%${search}%`),
        like(cards.senderName, `%${search}%`),
        like(cards.description, `%${search}%`),
      )!
    );
  }

  const where = and(...conditions);

  // Build sort
  const sortColumn =
    sort === 'received_date' ? cards.receivedDate :
    sort === 'sender_name' ? cards.senderName :
    sort === 'updated_at' ? cards.updatedAt :
    cards.createdAt;
  const orderFn = order === 'asc' ? asc : desc;

  // Get cards
  const cardList = await db.query.cards.findMany({
    where,
    with: {
      images: true,
      cardTags: {
        with: {
          tag: true,
        },
      },
    },
    orderBy: [orderFn(sortColumn)],
    limit: parseInt(limit),
    offset: parseInt(offset),
  });

  // Get total count
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(cards)
    .where(where);

  // Flatten tags
  const result = cardList.map((card) => ({
    ...card,
    tags: card.cardTags.map((ct) => ct.tag),
    cardTags: undefined,
  }));

  return c.json({
    cards: result,
    total: count,
    limit: parseInt(limit),
    offset: parseInt(offset),
  });
});

// ---------------------------------------------------------------------------
// GET /:id - Get a single card with images and tags
// ---------------------------------------------------------------------------

app.get('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
    with: {
      images: true,
      cardTags: {
        with: {
          tag: true,
        },
      },
    },
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  return c.json({
    ...card,
    tags: card.cardTags.map((ct) => ct.tag),
    cardTags: undefined,
  });
});

// ---------------------------------------------------------------------------
// POST / - Create a new card
// ---------------------------------------------------------------------------

app.post('/', requireAuth, zValidator('json', createCardSchema), async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const cardId = crypto.randomUUID();

  await db.insert(cards).values({
    id: cardId,
    userId,
    title: data.title,
    description: data.description || null,
    occasion: data.occasion || null,
    senderName: data.senderName || null,
    receivedDate: data.receivedDate || null,
    isFavorite: data.isFavorite ?? false,
    isArchived: data.isArchived ?? false,
  });

  const card = await db.query.cards.findFirst({
    where: eq(cards.id, cardId),
    with: {
      images: true,
      cardTags: {
        with: {
          tag: true,
        },
      },
    },
  });

  return c.json({
    ...card!,
    tags: card!.cardTags.map((ct) => ct.tag),
    cardTags: undefined,
  }, 201);
});

// ---------------------------------------------------------------------------
// PUT /:id - Update a card
// ---------------------------------------------------------------------------

app.put('/:id', requireAuth, zValidator('json', updateCardSchema), async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const existing = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
  });

  if (!existing) {
    return c.json({ error: 'Card not found' }, 404);
  }

  await db.update(cards)
    .set({
      title: data.title ?? existing.title,
      description: data.description !== undefined ? data.description : existing.description,
      occasion: data.occasion !== undefined ? data.occasion : existing.occasion,
      senderName: data.senderName !== undefined ? data.senderName : existing.senderName,
      receivedDate: data.receivedDate !== undefined ? data.receivedDate : existing.receivedDate,
      isFavorite: data.isFavorite ?? existing.isFavorite,
      isArchived: data.isArchived ?? existing.isArchived,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(cards.id, id));

  const card = await db.query.cards.findFirst({
    where: eq(cards.id, id),
    with: {
      images: true,
      cardTags: {
        with: {
          tag: true,
        },
      },
    },
  });

  return c.json({
    ...card!,
    tags: card!.cardTags.map((ct) => ct.tag),
    cardTags: undefined,
  });
});

// ---------------------------------------------------------------------------
// DELETE /:id - Delete a card and cascade-delete images from R2
// ---------------------------------------------------------------------------

app.delete('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
    with: {
      images: true,
    },
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Delete images from R2
  for (const image of card.images) {
    try {
      // Extract R2 key from the URL
      const url = image.imageUrl;
      // Handle both R2 public URL and proxy URL formats
      let key = url;
      if (url.startsWith('http')) {
        // R2 public URL: https://pub-xxx.r2.dev/images/userId/filename
        const urlObj = new URL(url);
        key = urlObj.pathname.startsWith('/') ? urlObj.pathname.slice(1) : urlObj.pathname;
      } else if (url.startsWith('/api/uploads/')) {
        // Proxy URL: /api/uploads/images/userId/filename
        key = url.replace('/api/uploads/', '');
      }
      const other = await c.env.DB.prepare('SELECT 1 FROM card_images WHERE image_url=? AND card_id!=? LIMIT 1')
        .bind(image.imageUrl,id).first();
      if (!other && key.startsWith('images/'+userId+'/')) await c.env.IMAGES.delete(key);
    } catch (error) {
      console.error('Failed to delete image from R2:', error);
    }
  }

  // Delete card (cascades to card_images, card_tags, album_cards, event_cards)
  await db.delete(cards).where(eq(cards.id, id));

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// PATCH /:id/favorite - Toggle favorite status
// ---------------------------------------------------------------------------

app.patch('/:id/favorite', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  await db.update(cards)
    .set({
      isFavorite: !card.isFavorite,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(cards.id, id));

  const updated = await db.query.cards.findFirst({
    where: eq(cards.id, id),
  });

  return c.json(updated);
});

// ---------------------------------------------------------------------------
// PATCH /:id/archive - Toggle archive status
// ---------------------------------------------------------------------------

app.patch('/:id/archive', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  await db.update(cards)
    .set({
      isArchived: !card.isArchived,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(cards.id, id));

  const updated = await db.query.cards.findFirst({
    where: eq(cards.id, id),
  });

  return c.json(updated);
});

// ---------------------------------------------------------------------------
// POST /:id/tags/:tagId - Add a tag to a card
// ---------------------------------------------------------------------------

app.post('/:id/tags/:tagId', requireAuth, async (c) => {
  const { id, tagId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Verify tag ownership
  const tag = await db.query.tags.findFirst({
    where: and(eq(tags.id, tagId), eq(tags.userId, userId)),
  });

  if (!tag) {
    return c.json({ error: 'Tag not found' }, 404);
  }

  // Check if already linked
  const existing = await db.query.cardTags.findFirst({
    where: and(eq(cardTags.cardId, id), eq(cardTags.tagId, tagId)),
  });

  if (existing) {
    return c.json({ message: 'Tag already added to card' });
  }

  await db.insert(cardTags).values({
    cardId: id,
    tagId,
  });

  return c.json({ success: true }, 201);
});

// ---------------------------------------------------------------------------
// DELETE /:id/tags/:tagId - Remove a tag from a card
// ---------------------------------------------------------------------------

app.delete('/:id/tags/:tagId', requireAuth, async (c) => {
  const { id, tagId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, id), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  await db.delete(cardTags)
    .where(and(eq(cardTags.cardId, id), eq(cardTags.tagId, tagId)));

  return c.json({ success: true });
});

export default app;
