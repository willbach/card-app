import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { eq, and } from 'drizzle-orm';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';
import { cards, cardImages } from '../db/schema';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Allowed image types
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

const reorderSchema = z.object({
  imageIds: z.array(z.string()).min(1),
});

// ---------------------------------------------------------------------------
// POST /:cardId/images - Upload an image for a card
// ---------------------------------------------------------------------------

app.post('/:cardId/images', requireAuth, async (c) => {
  const { cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  const formData = await c.req.formData();
  const file = (formData.get('image') as File | null) || (formData.get('file') as File | null);
  const imageType = (formData.get('imageType') as string | null) || 'front';

  if (!file) {
    return c.json({ error: 'No image provided' }, 400);
  }

  // Validate image type field
  const validTypes = ['front', 'back', 'inside_left', 'inside_right'];
  if (!validTypes.includes(imageType)) {
    return c.json({
      error: 'Invalid image type. Allowed: front, back, inside_left, inside_right',
    }, 400);
  }

  // Validate file type
  if (!ALLOWED_TYPES.includes(file.type)) {
    return c.json({
      error: 'Invalid file type. Allowed: JPEG, PNG, WebP, GIF',
    }, 400);
  }

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    return c.json({ error: 'Image too large (max 10MB)' }, 400);
  }

  const ext = file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1];

  // Buffer the file and compute a content hash for deduplication
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashHex = [...new Uint8Array(hashBuffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const key = `images/${userId}/${hashHex.slice(0, 40)}.${ext}`;

  // Build the public URL
  const r2PublicUrl = c.env.R2_PUBLIC_URL;
  const imageUrl = r2PublicUrl ? `${r2PublicUrl}/${key}` : `/api/uploads/${key}`;

  try {
    // Check if this exact image already exists in R2
    const existing = await c.env.IMAGES.head(key);
    if (!existing) {
      await c.env.IMAGES.put(key, arrayBuffer, {
        httpMetadata: {
          contentType: file.type,
          cacheControl: 'private, no-store',
        },
        customMetadata: {
          userId,
          cardId,
          originalName: file.name || 'unknown',
          uploadedAt: new Date().toISOString(),
        },
      });
    }

    // Get current max sort order for this card
    const existingImages = await db.query.cardImages.findMany({
      where: eq(cardImages.cardId, cardId),
    });
    const maxSortOrder = existingImages.reduce((max, img) => Math.max(max, img.sortOrder), -1);

    // Create DB record
    const imageId = crypto.randomUUID();
    await db.insert(cardImages).values({
      id: imageId,
      cardId,
      imageUrl,
      imageType,
      sortOrder: maxSortOrder + 1,
    });

    const record = await db.query.cardImages.findFirst({
      where: eq(cardImages.id, imageId),
    });

    return c.json(record, 201);
  } catch (error) {
    console.error('Card image upload error:', error);
    return c.json({ error: 'Failed to upload image' }, 500);
  }
});

// ---------------------------------------------------------------------------
// DELETE /:cardId/images/:imageId - Delete a card image
// ---------------------------------------------------------------------------

app.delete('/:cardId/images/:imageId', requireAuth, async (c) => {
  const { cardId, imageId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Get the image record
  const image = await db.query.cardImages.findFirst({
    where: and(eq(cardImages.id, imageId), eq(cardImages.cardId, cardId)),
  });

  if (!image) {
    return c.json({ error: 'Image not found' }, 404);
  }

  // Delete from R2
  try {
    const url = image.imageUrl;
    let key = url;
    if (url.startsWith('http')) {
      const urlObj = new URL(url);
      key = urlObj.pathname.startsWith('/') ? urlObj.pathname.slice(1) : urlObj.pathname;
    } else if (url.startsWith('/api/uploads/')) {
      key = url.replace('/api/uploads/', '');
    }
    const other = await c.env.DB.prepare('SELECT 1 FROM card_images WHERE image_url=? AND id!=? LIMIT 1')
        .bind(image.imageUrl,imageId).first();
      if (!other && key.startsWith('images/'+userId+'/')) await c.env.IMAGES.delete(key);
  } catch (error) {
    console.error('Failed to delete image from R2:', error);
  }

  // Delete DB record
  await db.delete(cardImages).where(eq(cardImages.id, imageId));

  return c.json({ success: true });
});

// ---------------------------------------------------------------------------
// PUT /:cardId/images/reorder - Reorder images for a card
// ---------------------------------------------------------------------------

app.put('/:cardId/images/reorder', requireAuth, zValidator('json', reorderSchema), async (c) => {
  const { cardId } = c.req.param();
  const userId = getUserId(c);
  const db = c.get('db');
  const { imageIds } = c.req.valid('json');

  // Verify card ownership
  const card = await db.query.cards.findFirst({
    where: and(eq(cards.id, cardId), eq(cards.userId, userId)),
  });

  if (!card) {
    return c.json({ error: 'Card not found' }, 404);
  }

  // Update sort order for each image
  for (let i = 0; i < imageIds.length; i++) {
    await db.update(cardImages)
      .set({ sortOrder: i })
      .where(and(eq(cardImages.id, imageIds[i]), eq(cardImages.cardId, cardId)));
  }

  // Return updated images
  const images = await db.query.cardImages.findMany({
    where: eq(cardImages.cardId, cardId),
    orderBy: [cardImages.sortOrder],
  });

  return c.json({ images });
});

export default app;
