import { Hono } from 'hono';
import { Env, Variables } from '../types/env';
import { requireAuth, getUserId } from '../middleware/auth';

const app = new Hono<{ Bindings: Env; Variables: Variables }>();

// Allowed image types
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

// ---------------------------------------------------------------------------
// GET /uploads/images/:userId/:filename - Serve images from R2
// ---------------------------------------------------------------------------
// Only the owner can load a card photo.

app.get('/images/:userId/:filename', async (c) => {
  if (!c.get('userId') || c.get('userId')!==c.req.param('userId'))return c.notFound();
  const key = `images/${c.req.param('userId')}/${c.req.param('filename')}`;
  const object = await c.env.IMAGES.get(key);

  if (!object) return c.notFound();

  const headers = new Headers();
  headers.set('Content-Type', object.httpMetadata?.contentType || 'image/jpeg');
  headers.set('Cache-Control', 'private, no-store');
  headers.set('ETag', object.httpEtag);

  return new Response(object.body, { headers });
});

// ---------------------------------------------------------------------------
// POST /uploads/image - Upload an image to R2
// ---------------------------------------------------------------------------
// Accept multipart/form-data with an 'image' field.

app.post('/image', requireAuth, async (c) => {
  const userId = getUserId(c);

  const formData = await c.req.formData();
  const file = (formData.get('image') as File | null) || (formData.get('file') as File | null);

  if (!file) {
    return c.json({ error: 'No image provided' }, 400);
  }

  // Validate file type
  if (!ALLOWED_TYPES.includes(file.type)) {
    return c.json({
      error: 'Invalid image type. Allowed: JPEG, PNG, WebP, GIF',
    }, 400);
  }

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    return c.json({
      error: 'Image too large (max 10MB)',
    }, 400);
  }

  const ext = file.type.split('/')[1] === 'jpeg' ? 'jpg' : file.type.split('/')[1];

  // Buffer the file and compute a content hash for deduplication
  const arrayBuffer = await file.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', arrayBuffer);
  const hashHex = [...new Uint8Array(hashBuffer)]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const key = `images/${userId}/${hashHex.slice(0, 40)}.${ext}`;

  // Build the public URL — prefer R2 direct URL, fall back to proxy
  const r2PublicUrl = c.env.R2_PUBLIC_URL;
  const buildUrl = (k: string) =>
    r2PublicUrl ? `${r2PublicUrl}/${k}` : `/api/uploads/${k}`;

  try {
    // Check if this exact image already exists
    const existing = await c.env.IMAGES.head(key);
    if (existing) {
      return c.json({
        success: true,
        url: buildUrl(key),
        key,
        size: file.size,
        type: file.type,
        deduplicated: true,
      }, 200);
    }

    await c.env.IMAGES.put(key, arrayBuffer, {
      httpMetadata: {
        contentType: file.type,
        cacheControl: 'private, no-store',
      },
      customMetadata: {
        userId,
        originalName: file.name || 'unknown',
        uploadedAt: new Date().toISOString(),
      },
    });

    return c.json({
      success: true,
      url: buildUrl(key),
      key,
      size: file.size,
      type: file.type,
    }, 201);
  } catch (error) {
    console.error('Upload error:', error);
    return c.json({ error: 'Failed to upload image' }, 500);
  }
});

// ---------------------------------------------------------------------------
// DELETE /uploads/images/:userId/:filename - Delete an uploaded image
// ---------------------------------------------------------------------------

app.delete('/images/:userId/:filename', requireAuth, async (c) => {
  const authUserId = getUserId(c);
  const pathUserId = c.req.param('userId');
  const filename = c.req.param('filename');

  // Verify ownership
  if (pathUserId !== authUserId) {
    return c.json({ error: 'Unauthorized' }, 403);
  }

  const key = `images/${pathUserId}/${filename}`;

  try {
    await c.env.IMAGES.delete(key);
    return c.json({ success: true });
  } catch (error) {
    console.error('Delete error:', error);
    return c.json({ error: 'Failed to delete image' }, 500);
  }
});

export default app;
