import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';
import { albums, albumCards, cards } from '../db/schema';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Validation schemas
const createAlbumSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().nullable().optional(),
  coverImageUrl: z.string().nullable().optional(),
});

const updateAlbumSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().nullable().optional(),
  coverImageUrl: z.string().nullable().optional(),
});

// ---------------------------------------------------------------------------
// GET / - List albums with card counts
// ---------------------------------------------------------------------------

app.get('/', requireAuth, async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');

  const albumList = await db.query.albums.findMany({
    where: eq(albums.userId, userId),
    orderBy: [desc(albums.updatedAt)],
  });

  // Get card counts for each album
  const albumIds = albumList.map((a) => a.id);
  let countMap = new Map<string, number>();

  if (albumIds.length > 0) {
    const cardCounts = await db
      .select({
        albumId: albumCards.albumId,
        count: sql<number>`count(*)`,
      })
      .from(albumCards)
      .where(inArray(albumCards.albumId, albumIds))
      .groupBy(albumCards.albumId);

    countMap = new Map(cardCounts.map((r) => [r.albumId, r.count]));
  }

  const albumsWithCounts = albumList.map((album) => ({
    ...album,
    cardCount: countMap.get(album.id) || 0,
  }));

  return c.json({ albums: albumsWithCounts });
});

// ---------------------------------------------------------------------------
// GET /:id - Get album with its cards
// ---------------------------------------------------------------------------

app.get('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const { limit = '20', offset = '0' } = c.req.query();

  const album = await db.query.albums.findFirst({
    where: and(eq(albums.id, id), eq(albums.userId, userId)),
  });

  if (!album) {
    return c.json({ error: 'Album not found' }, 404);
  }

  // Get cards in this album
  const cardLinks = await db
    .select({ cardId: albumCards.cardId, addedAt: albumCards.addedAt })
    .from(albumCards)
    .where(eq(albumCards.albumId, id))
    .orderBy(desc(albumCards.addedAt))
    .limit(parseInt(limit))
    .offset(parseInt(offset));

  const cardIds = cardLinks.map((r) => r.cardId);

  let cardList: any[] = [];
  if (cardIds.length > 0) {
    cardList = await db.query.cards.findMany({
      where: inArray(cards.id, cardIds),
      with: {
        images: true,
        cardTags: {
          with: {
            tag: true,
          },
        },
      },
    });

    // Flatten tags
    cardList = cardList.map((card) => ({
      ...card,
      tags: card.cardTags.map((ct: any) => ct.tag),
      cardTags: undefined,
    }));
  }

  // Get total count
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)` })
    .from(albumCards)
    .where(eq(albumCards.albumId, id));

  return c.json({
    album,
    cards: cardList,
    totalCards: count,
  });
});

// ---------------------------------------------------------------------------
// POST / - Create an album
// ---------------------------------------------------------------------------

app.post('/', requireAuth, zValidator('json', createAlbumSchema), async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const albumId = crypto.randomUUID();

  await db.insert(albums).values({
    id: albumId,
    userId,
    name: data.name,
    description: data.description || null,
    coverImageUrl: data.coverImageUrl || null,
  });

  const album = await db.query.albums.findFirst({
    where: eq(albums.id, albumId),
  });

  return c.json(album, 201);
});

// ---------------------------------------------------------------------------
// PUT /:id - Update an album
// ---------------------------------------------------------------------------

app.put('/:id', requireAuth, zValidator('json', updateAlbumSchema), async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const album = await db.query.albums.findFirst({
    where: and(eq(albums.id, id), eq(albums.userId, userId)),
  });

  if (!album) {
    return c.json({ error: 'Album not found' }, 404);
  }

  await db.update(albums)
    .set({
      name: data.name ?? album.name,
      description: data.description !== undefined ? data.description : album.description,
      coverImageUrl: data.coverImageUrl !== undefined ? data.coverImageUrl : album.coverImageUrl,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(albums.id, id));

  const updated = await db.query.albums.findFirst({
    where: eq(albums.id, id),
  });

  return c.json(updated);
});

// ---------------------------------------------------------------------------
// DELETE /:id - Delete an album
// ---------------------------------------------------------------------------

app.delete('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const album = await db.query.albums.findFirst({
    where: and(eq(albums.id, id), eq(albums.userId, userId)),
  });

  if (!album) {
    return c.json({ error: 'Album not found' }, 404);
  }

  // Cascades to album_cards
  await db.delete(albums).where(eq(albums.id, id));

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// POST /:id/cards/:cardId - Add a card to an album
// ---------------------------------------------------------------------------

app.post('/:id/cards/:cardId', requireAuth, async (c) => {
  const { id, cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify album ownership
  const album = await db.query.albums.findFirst({
    where: and(eq(albums.id, id), eq(albums.userId, userId)),
  });

  if (!album) {
    return c.json({ error: 'Album not found' }, 404);
  }

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Check if already in album
  const existing = await db.query.albumCards.findFirst({
    where: and(eq(albumCards.albumId, id), eq(albumCards.cardId, cardId)),
  });

  if (existing) {
    return c.json({ message: 'Card already in album' });
  }

  await db.insert(albumCards).values({
    albumId: id,
    cardId,
  });

  return c.json({ success: true }, 201);
});

// ---------------------------------------------------------------------------
// DELETE /:id/cards/:cardId - Remove a card from an album
// ---------------------------------------------------------------------------

app.delete('/:id/cards/:cardId', requireAuth, async (c) => {
  const { id, cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify album ownership
  const album = await db.query.albums.findFirst({
    where: and(eq(albums.id, id), eq(albums.userId, userId)),
  });

  if (!album) {
    return c.json({ error: 'Album not found' }, 404);
  }

  await db.delete(albumCards)
    .where(and(eq(albumCards.albumId, id), eq(albumCards.cardId, cardId)));

  return c.json({ success: true });
});

export default app;
