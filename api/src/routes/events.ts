import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and, desc, sql, inArray } from 'drizzle-orm';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';
import { events, eventCards, cards } from '../db/schema';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Validation schemas
const createEventSchema = z.object({
  name: z.string().min(1).max(100),
  date: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

const updateEventSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  date: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

// ---------------------------------------------------------------------------
// GET / - List events with card counts
// ---------------------------------------------------------------------------

app.get('/', requireAuth, async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');

  const eventList = await db.query.events.findMany({
    where: eq(events.userId, userId),
    orderBy: [desc(events.date), desc(events.createdAt)],
  });

  // Get card counts for each event
  const eventIds = eventList.map((e) => e.id);
  let countMap = new Map<string, number>();

  if (eventIds.length > 0) {
    const cardCounts = await db
      .select({
        eventId: eventCards.eventId,
        count: sql<number>`count(*)`,
      })
      .from(eventCards)
      .where(inArray(eventCards.eventId, eventIds))
      .groupBy(eventCards.eventId);

    countMap = new Map(cardCounts.map((r) => [r.eventId, r.count]));
  }

  const eventsWithCounts = eventList.map((event) => ({
    ...event,
    cardCount: countMap.get(event.id) || 0,
  }));

  return c.json({ events: eventsWithCounts });
});

// ---------------------------------------------------------------------------
// GET /:id - Get event with its cards
// ---------------------------------------------------------------------------

app.get('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const { limit = '20', offset = '0' } = c.req.query();

  const event = await db.query.events.findFirst({
    where: and(eq(events.id, id), eq(events.userId, userId)),
  });

  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  // Get cards for this event
  const cardLinks = await db
    .select({ cardId: eventCards.cardId })
    .from(eventCards)
    .where(eq(eventCards.eventId, id))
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
    .from(eventCards)
    .where(eq(eventCards.eventId, id));

  return c.json({
    event,
    cards: cardList,
    totalCards: count,
  });
});

// ---------------------------------------------------------------------------
// POST / - Create an event
// ---------------------------------------------------------------------------

app.post('/', requireAuth, zValidator('json', createEventSchema), async (c) => {
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const eventId = crypto.randomUUID();

  await db.insert(events).values({
    id: eventId,
    userId,
    name: data.name,
    date: data.date || null,
    description: data.description || null,
  });

  const event = await db.query.events.findFirst({
    where: eq(events.id, eventId),
  });

  return c.json(event, 201);
});

// ---------------------------------------------------------------------------
// PUT /:id - Update an event
// ---------------------------------------------------------------------------

app.put('/:id', requireAuth, zValidator('json', updateEventSchema), async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const data = c.req.valid('json');

  const event = await db.query.events.findFirst({
    where: and(eq(events.id, id), eq(events.userId, userId)),
  });

  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  await db.update(events)
    .set({
      name: data.name ?? event.name,
      date: data.date !== undefined ? data.date : event.date,
      description: data.description !== undefined ? data.description : event.description,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(events.id, id));

  const updated = await db.query.events.findFirst({
    where: eq(events.id, id),
  });

  return c.json(updated);
});

// ---------------------------------------------------------------------------
// DELETE /:id - Delete an event
// ---------------------------------------------------------------------------

app.delete('/:id', requireAuth, async (c) => {
  const { id } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  const event = await db.query.events.findFirst({
    where: and(eq(events.id, id), eq(events.userId, userId)),
  });

  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  // Cascades to event_cards
  await db.delete(events).where(eq(events.id, id));

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// POST /:id/cards/:cardId - Add a card to an event
// ---------------------------------------------------------------------------

app.post('/:id/cards/:cardId', requireAuth, async (c) => {
  const { id, cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify event ownership
  const event = await db.query.events.findFirst({
    where: and(eq(events.id, id), eq(events.userId, userId)),
  });

  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Check if already in event
  const existing = await db.query.eventCards.findFirst({
    where: and(eq(eventCards.eventId, id), eq(eventCards.cardId, cardId)),
  });

  if (existing) {
    return c.json({ message: 'Card already in event' });
  }

  await db.insert(eventCards).values({
    eventId: id,
    cardId,
  });

  return c.json({ success: true }, 201);
});

// ---------------------------------------------------------------------------
// DELETE /:id/cards/:cardId - Remove a card from an event
// ---------------------------------------------------------------------------

app.delete('/:id/cards/:cardId', requireAuth, async (c) => {
  const { id, cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify event ownership
  const event = await db.query.events.findFirst({
    where: and(eq(events.id, id), eq(events.userId, userId)),
  });

  if (!event) {
    return c.json({ error: 'Event not found' }, 404);
  }

  await db.delete(eventCards)
    .where(and(eq(eventCards.eventId, id), eq(eventCards.cardId, cardId)));

  return c.json({ success: true });
});

export default app;
