import {ApiError} from './userErrors';
import { Platform } from 'react-native';
import { Card, CardImage, CardImageType, Tag, Album, CardEvent } from '../types/card';
import { CardFilters } from '../types/api';

// API base URL - empty string in production (same-origin), localhost for dev
export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787';

type SessionBinding={
  userId:string;
  sessionId:string;
  getToken:(fresh:boolean)=>Promise<string|null>;
  onBlocked:()=>void;
};
type Session={
  binding?:SessionBinding;
  token:string|null;
  expires?:number;
  refresh?:Promise<string>;
  deleting?:boolean;
  blocked?:boolean;
};

// Refreshes, retries and callbacks belong to one specific Clerk session.
// Even a new sign-in as the same user gets a separate cache.
let current:Session={token:null};
export function bindSession(binding:SessionBinding){
  const session:Session={binding,token:null};
  current=session;
  return ()=>{if(current===session)current={token:null};};
}

// Also used by the standalone API test client with a fixed token.
export function setAuthToken(token:string|null){current={token};}
export const getAuthToken=()=>current.token;

function checkSession(session:Session){
  if(current!==session||session.blocked)throw new ApiError(401);
}

function claims(token:string){
  try{
    const payload=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
    return JSON.parse(atob(payload.padEnd(Math.ceil(payload.length/4)*4,'=')));
  }catch{return null;}
}

async function tokenFor(session:Session,rejected?:string):Promise<string>{
  checkSession(session);
  const {binding,token}=session;
  if(!binding){
    if(!token)throw new ApiError(401);
    return token;
  }
  if(session.refresh)return session.refresh;
  if(token&&token!==rejected&&(session.expires??0)>Date.now()/1000+10)return token;
  session.token=null;
  const refresh=async()=>{
    // Recover from a temporarily missing or stale SDK token once. A failed
    // refresh leaves the getter intact for a subsequent Retry.
    for(const fresh of rejected?[true]:[false,true]){
      checkSession(session);
      let value:string|null;
      try{value=await binding.getToken(fresh);}
      catch{if(fresh)throw new ApiError(0);continue;}
      checkSession(session);
      const data=value&&claims(value);
      if(!value||data?.sub!==binding.userId||data?.sid!==binding.sessionId)continue;
      session.token=value;
      session.expires=data.exp;
      return value;
    }
    throw new ApiError(401);
  };
  session.refresh=refresh().finally(()=>{session.refresh=undefined;});
  return session.refresh;
}

export async function getValidToken():Promise<string|null>{
  const session=current;
  try{
    const token=await tokenFor(session);
    return current===session&&!session.blocked?token:null;
  }catch{return null;}
}

function block(session:Session){
  if(current!==session||session.blocked)return;
  session.blocked=true;
  session.token=null;
  if(!session.deleting)session.binding?.onBlocked();
}

async function authenticatedFetch(session:Session,url:string,options:RequestInit){
  let token=await tokenFor(session);
  for(let attempt=0;;attempt++){
    checkSession(session);
    const headers=new Headers(options.headers);
    headers.set('Authorization','Bearer '+token);
    const response=await fetch(url,{...options,headers});
    checkSession(session);
    if(response.status!==401)return response;
    // React Native responses need not support clone(). Error bodies are
    // consumed here, while callers receive only a safe status.
    const reason=await response.json().catch(()=>null);
    checkSession(session);
    if(reason?.error==='Account deletion in progress'){
      block(session);
      throw new ApiError(401);
    }
    if(attempt||!session.binding)throw new ApiError(401);
    token=await tokenFor(session,token);
  }
}

export async function scopedFetch(scope:string,url:string,options:RequestInit={}){
  const session=current;
  if(!scope||session.binding?.userId!==scope||
    !url.startsWith(API_BASE_URL.replace(/\/$/,'')+'/api/'))throw new ApiError(401);
  return authenticatedFetch(session,url,options);
}

// JSON requests and multipart uploads share the same error boundary.
async function apiFetch<T>(endpoint:string,options:RequestInit={}):Promise<T>{
  const upload=options.body instanceof FormData;
  const headers:Record<string,string>=upload?{}:{'Content-Type':'application/json'};
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),upload?45000:20000);
  try{
    const response=await authenticatedFetch(current,API_BASE_URL+endpoint,{
      ...options,headers:{...headers,...options.headers},signal:controller.signal,
    });
    if(!response.ok)throw new ApiError(response.status);
    if(response.status===204)return undefined as T;
    return await response.json() as T;
  }catch(error){
    if(error instanceof ApiError)throw error;
    if(controller.signal.aborted)throw new ApiError(408);
    throw new ApiError(error instanceof SyntaxError?502:0);
  }finally{clearTimeout(timeout);}
}

function apiUpload<T>(endpoint:string,body:FormData){
  return apiFetch<T>(endpoint,{method:'POST',body});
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

export async function deleteAccount(owner?:string|null){
  const session=current;
  if(owner!==undefined&&(!owner||session.binding?.userId!==owner))throw new ApiError(401);
  session.deleting=true;
  try{
    const result=await apiFetch<{accepted:boolean}>('/api/account',{method:'DELETE'});
    if(session!==current)throw new ApiError(401);
    if(result.accepted===true)block(session);
    return result;
  }catch(error){
    // A concurrent request can see the server's deletion block before
    // DELETE returns. Let the account screen finish this sign-out once.
    if(current===session&&session.blocked)return {accepted:true};
    throw error;
  }finally{
    session.deleting=false;
  }
}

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

export function freeMembership(){
  return apiFetch<{free:boolean;expiresAt:number|null}>('/api/promotions');
}
