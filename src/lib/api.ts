import { Platform } from 'react-native';
import { Card, CardImage, CardImageType, Tag, Album, CardEvent } from '../types/card';
import { CardFilters } from '../types/api';

// API base URL - empty string in production (same-origin), localhost for dev
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

// Token storage (will be set by Clerk)
let authToken: string | null = null;
let authTokenGetter: (() => Promise<string | null>) | null = null;
let onUnauthorized: (() => void | Promise<void>) | null = null;
let signingOut = false;
let cachedTokenExp: number = 0;
let refreshPromise: Promise<string | null> | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
  if (token) {
    signingOut = false;
    try {
      const payload = JSON.parse(atob(token.split('.')[1]));
      cachedTokenExp = payload.exp || 0;
    } catch {
      cachedTokenExp = 0;
    }
  } else {
    cachedTokenExp = 0;
  }
};

export const setAuthTokenGetter = (getter: (() => Promise<string | null>) | null) => {
  authTokenGetter = getter;
};

export const setOnUnauthorized = (handler: (() => void | Promise<void>) | null) => {
  onUnauthorized = handler;
};

export const getAuthToken = () => authToken;

// Get a valid token, refreshing only when needed (10s buffer before expiry)
export async function getValidToken(): Promise<string | null> {
  if (!authTokenGetter) return authToken;

  const now = Math.floor(Date.now() / 1000);
  if (authToken && cachedTokenExp > now + 10) {
    return authToken;
  }

  if (!refreshPromise) {
    refreshPromise = authTokenGetter().then((token) => {
      if (token) setAuthToken(token);
      refreshPromise = null;
      return token;
    }).catch(() => {
      refreshPromise = null;
      return null;
    });
  }
  return refreshPromise;
}

// Generic fetch wrapper with auth
async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };

  const token = await getValidToken();
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Request failed' }));
    const message = error.detail || error.error || 'Request failed';

    if (response.status === 401 && token && onUnauthorized && !signingOut) {
      signingOut = true;
      Promise.resolve(onUnauthorized()).finally(() => {
        signingOut = false;
      });
    }
    throw new Error(message);
  }

  // Handle 204 No Content
  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

// File upload helper (no JSON content-type)
async function apiUpload<T>(
  endpoint: string,
  formData: FormData
): Promise<T> {
  const token = await getValidToken();
  const headers: Record<string, string> = {};
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    method: 'POST',
    headers,
    body: formData,
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ error: 'Upload failed' }));
    const message = error.detail || error.error || 'Upload failed';
    throw new Error(message);
  }

  return response.json();
}

// ─── Cards API ───────────────────────────────────────────────────────────────

export const cardsApi = {
  list: async (filters?: CardFilters): Promise<Card[]> => {
    const params = new URLSearchParams();
    if (filters?.occasion) params.set('occasion', filters.occasion);
    if (filters?.isFavorite !== undefined) params.set('favorite', String(filters.isFavorite));
    if (filters?.isArchived !== undefined) params.set('archived', String(filters.isArchived));

    if (filters?.search) params.set('search', filters.search);
    if (filters?.sort === 'sender_asc') { params.set('sort','sender_name'); params.set('order','asc'); }
    const cards: Card[] = [];
    params.set('limit', '100');
    while (true) {
      params.set('offset', String(cards.length));
      const page = await apiFetch<{cards:Card[]; total:number}>(`/api/cards?${params}`);
      cards.push(...page.cards);
      if (!page.cards.length || cards.length >= page.total) break;
    }
    return filters?.tagId ? cards.filter(c => c.tags.some(t => t.id === filters.tagId)) : cards;
  },

  get: async (id: string): Promise<Card> => {
    const res = await apiFetch<Card>(`/api/cards/${id}`);
    return res;
  },

  create: async (data: {
    title: string;
    description?: string;
    occasion?: string;
    senderName?: string;
    receivedDate?: string;
  }): Promise<Card> => {
    const res = await apiFetch<Card>('/api/cards', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res;
  },

  update: async (id: string, data: {
    title?: string;
    description?: string;
    occasion?: string;
    senderName?: string;
    receivedDate?: string;
  }): Promise<Card> => {
    const res = await apiFetch<Card>(`/api/cards/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res;
  },

  delete: async (id: string): Promise<void> => {
    await apiFetch<void>(`/api/cards/${id}`, { method: 'DELETE' });
  },

  toggleFavorite: async (id: string): Promise<Card> => {
    const res = await apiFetch<Card>(`/api/cards/${id}/favorite`, {
      method: 'PATCH',
    });
    return res;
  },

  toggleArchive: async (id: string): Promise<Card> => {
    const res = await apiFetch<Card>(`/api/cards/${id}/archive`, {
      method: 'PATCH',
    });
    return res;
  },

  addTag: async (cardId: string, tagId: string): Promise<void> => {
    await apiFetch<void>(`/api/cards/${cardId}/tags/${tagId}`, {
      method: 'POST',
    });
  },

  removeTag: async (cardId: string, tagId: string): Promise<void> => {
    await apiFetch<void>(`/api/cards/${cardId}/tags/${tagId}`, {
      method: 'DELETE',
    });
  },
};

// ─── Card Images API ─────────────────────────────────────────────────────────

export const cardImagesApi = {
  upload: async (cardId: string, imageUri: string, imageType: CardImageType): Promise<CardImage> => {
    const formData = new FormData();
    formData.append('imageType', imageType);

    await appendImage(formData, imageUri);

    const res = await apiUpload<CardImage>(`/api/cards/${cardId}/images`, formData);
    return res;
  },

  delete: async (cardId: string, imageId: string): Promise<void> => {
    await apiFetch<void>(`/api/cards/${cardId}/images/${imageId}`, {
      method: 'DELETE',
    });
  },

  reorder: async (cardId: string, imageIds: string[]): Promise<void> => {
    await apiFetch<void>(`/api/cards/${cardId}/images/reorder`, {
      method: 'PUT',
      body: JSON.stringify({ imageIds }),
    });
  },
};

// ─── Tags API ────────────────────────────────────────────────────────────────

export const tagsApi = {
  list: async (): Promise<Tag[]> => {
    const res = await apiFetch<{ tags: Tag[] }>('/api/tags');
    return res.tags;
  },

  create: async (data: { name: string; color?: string }): Promise<Tag> => {
    const res = await apiFetch<Tag>('/api/tags', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res;
  },

  update: async (id: string, data: { name?: string; color?: string }): Promise<Tag> => {
    const res = await apiFetch<Tag>(`/api/tags/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res;
  },

  delete: async (id: string): Promise<void> => {
    await apiFetch<void>(`/api/tags/${id}`, { method: 'DELETE' });
  },
};

// ─── Albums API ──────────────────────────────────────────────────────────────

export const albumsApi = {
  list: async (): Promise<Album[]> => {
    const res = await apiFetch<{ albums: Album[] }>('/api/albums');
    return res.albums;
  },

  get: async (id: string): Promise<Album & { cards: Card[] }> => {
    const res = await apiFetch<{ album: Album; cards: Card[] }>(`/api/albums/${id}`);
    return { ...res.album, cards: res.cards };
  },

  create: async (data: { name: string; description?: string }): Promise<Album> => {
    const res = await apiFetch<Album>('/api/albums', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res;
  },

  update: async (id: string, data: { name?: string; description?: string }): Promise<Album> => {
    const res = await apiFetch<Album>(`/api/albums/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res;
  },

  delete: async (id: string): Promise<void> => {
    await apiFetch<void>(`/api/albums/${id}`, { method: 'DELETE' });
  },

  addCard: async (albumId: string, cardId: string): Promise<void> => {
    await apiFetch<void>(`/api/albums/${albumId}/cards/${cardId}`, {
      method: 'POST',
    });
  },

  removeCard: async (albumId: string, cardId: string): Promise<void> => {
    await apiFetch<void>(`/api/albums/${albumId}/cards/${cardId}`, {
      method: 'DELETE',
    });
  },
};

// ─── Events API ──────────────────────────────────────────────────────────────

export const eventsApi = {
  list: async (): Promise<CardEvent[]> => {
    const res = await apiFetch<{ events: CardEvent[] }>('/api/events');
    return res.events;
  },

  get: async (id: string): Promise<CardEvent & { cards: Card[] }> => {
    const res = await apiFetch<{ event: CardEvent; cards: Card[] }>(`/api/events/${id}`);
    return { ...res.event, cards: res.cards };
  },

  create: async (data: { name: string; date?: string; description?: string }): Promise<CardEvent> => {
    const res = await apiFetch<CardEvent>('/api/events', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    return res;
  },

  update: async (id: string, data: { name?: string; date?: string; description?: string }): Promise<CardEvent> => {
    const res = await apiFetch<CardEvent>(`/api/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    return res;
  },

  delete: async (id: string): Promise<void> => {
    await apiFetch<void>(`/api/events/${id}`, { method: 'DELETE' });
  },

  addCard: async (eventId: string, cardId: string): Promise<void> => {
    await apiFetch<void>(`/api/events/${eventId}/cards/${cardId}`, {
      method: 'POST',
    });
  },

  removeCard: async (eventId: string, cardId: string): Promise<void> => {
    await apiFetch<void>(`/api/events/${eventId}/cards/${cardId}`, {
      method: 'DELETE',
    });
  },
};

// ─── Uploads API ─────────────────────────────────────────────────────────────

export const uploadsApi = {
  uploadImage: async (imageUri: string): Promise<{ url: string }> => {
    const formData = new FormData();
    await appendImage(formData, imageUri);

    return apiUpload<{ url: string }>('/api/uploads/image', formData);
  },
};

export const deleteAccount = () => apiFetch<void>('/api/account', {method:'DELETE'});

async function appendImage(form:FormData, uri:string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    form.append('image', blob, 'photo.' + blob.type.split('/')[1]);
  } else {
    const name = uri.split('/').pop() || 'photo.jpg';
    const extension = name.split('.').pop()?.toLowerCase();
    const type = extension && ['png','webp','gif'].includes(extension) ? 'image/'+extension : 'image/jpeg';
    form.append('image', {uri, name, type} as any);
  }
}
