import {ApiError,userMessage} from '../lib/userErrors';
import {useFocusEffect} from 'expo-router';
import { useState, useEffect, useCallback, useRef } from 'react';
import { cardsApi, tagsApi, albumsApi, eventsApi } from '../lib/api';
import { Card, Tag, Album, CardEvent } from '../types/card';
import { CardFilters } from '../types/api';

// ─── Generic Query Hook ──────────────────────────────────────────────────────

interface QueryState<T> {
  data: T | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

function useQuery<T>(fetcher: () => Promise<T>, deps: any[] = []): QueryState<T> {
  const [data, setData] = useState<T | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const fetch = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await fetcher();
      if(result==null)throw new ApiError(502);
      if (mountedRef.current) {
        setData(result);
      }
    } catch (err) {
      if (mountedRef.current) {
        setError(userMessage(err,'We couldn’t load this page. Please try again.'));
      }
    } finally {
      if (mountedRef.current) {
        setIsLoading(false);
      }
    }
  }, deps);

  useFocusEffect(useCallback(() => {
    mountedRef.current = true;
    fetch();
    return () => {
      mountedRef.current = false;
    };
  }, [fetch]));

  return { data, isLoading, error, refetch: fetch };
}

// ─── Cards Hooks ─────────────────────────────────────────────────────────────

export function useCards(filters?: CardFilters) {
  return useQuery<Card[]>(
    () => cardsApi.list(filters),
    [filters?.occasion, filters?.isFavorite, filters?.isArchived, filters?.tagId, filters?.search, filters?.sort]
  );
}

export function useCard(id: string) {
  return useQuery<Card>(
    () => cardsApi.get(id),
    [id]
  );
}

// ─── Tags Hooks ──────────────────────────────────────────────────────────────

export function useTags() {
  return useQuery<Tag[]>(
    () => tagsApi.list(),
    []
  );
}

// ─── Albums Hooks ────────────────────────────────────────────────────────────

export function useAlbums() {
  return useQuery<Album[]>(
    () => albumsApi.list(),
    []
  );
}

export function useAlbum(id: string) {
  return useQuery<Album & { cards: Card[] }>(
    () => albumsApi.get(id),
    [id]
  );
}

// ─── Events Hooks ────────────────────────────────────────────────────────────

export function useEvents() {
  return useQuery<CardEvent[]>(
    () => eventsApi.list(),
    []
  );
}

export function useEvent(id: string) {
  return useQuery<CardEvent & { cards: Card[] }>(
    () => eventsApi.get(id),
    [id]
  );
}
