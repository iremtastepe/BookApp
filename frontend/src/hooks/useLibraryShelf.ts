// Tek bir rafin verisi: yukleme, "daha fazla" sayfalama ve yenileme.
//
// - Ekran her odaga geldiginde ve filtreler degistiginde yeniden yuklenir.
// - enabled: false iken (raf ekranda degilken) istek atilmaz.
// - Filtre degisince sayfalama basa doner. Yeni sonuc gelene kadar eski kitaplar ekranda kalir (stale: true).
// - Yenilemede o ana kadar acilmis tum sayfalar birlikte istenir; boylece liste kisalmaz.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '../api/ApiError';
import { fetchLibraryPage, LibraryFilters, ShelfDefinition } from '../api/library';
import { UserBookDto } from '../api/types';

type Result = { queryKey: string; items: UserBookDto[]; total: number };

export type LibraryShelfState = {
  definition: ShelfDefinition;
  // null: bu filtreler icin gosterilecek veri henuz yok.
  items: UserBookDto[] | null;
  total: number;
  stale: boolean; // ekrandaki veri onceki filtrelere ait, yenisi yukleniyor
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => void;
  reload: () => Promise<void>;
};

export function useLibraryShelf(
  definition: ShelfDefinition,
  filters: LibraryFilters,
  enabled = true,
): LibraryShelfState {
  const { search, favoritesOnly, sort } = filters;
  const queryKey = JSON.stringify([definition.statuses, search, favoritesOnly, sort]);

  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Ust uste gelen isteklerde yalnizca en son baslatilanin sonucu kullanilir.
  const latestRequest = useRef(0);
  const wanted = useRef({ queryKey: '', pages: 1 });

  const reload = useCallback(async () => {
    if (!enabled) return;
    const requestId = ++latestRequest.current;
    if (wanted.current.queryKey !== queryKey) wanted.current = { queryKey, pages: 1 };
    setLoading(true);
    setError(null);

    try {
      const responses = await Promise.all(
        Array.from({ length: wanted.current.pages }, (_, index) =>
          fetchLibraryPage(definition.statuses, { search, favoritesOnly, sort }, index + 1),
        ),
      );
      if (requestId !== latestRequest.current) return;

      // Istekler arasinda kitaplik degisirse ayni kayit iki sayfada gelebilir; id'ye gore teke indirilir.
      const unique = new Map<number, UserBookDto>();
      for (const response of responses) {
        for (const item of response.items) unique.set(item.id, item);
      }
      setResult({ queryKey, items: [...unique.values()], total: responses[responses.length - 1].totalCount });
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [definition, enabled, queryKey, search, favoritesOnly, sort]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const stale = result !== null && result.queryKey !== queryKey;
  // Yeni filtrelerin istegi basarisiz olduysa eski filtrenin sonuclari gosterilmez (yaniltici olur).
  const visible = stale && error !== null ? null : result;
  const hasMore = visible !== null && !stale && visible.items.length < visible.total;

  function loadMore() {
    if (loading || !hasMore) return;
    // Onceki "daha fazla" basarisiz olduysa sayfa sayisi tekrar artirilmaz.
    if (error === null) wanted.current = { queryKey, pages: wanted.current.pages + 1 };
    void reload();
  }

  return {
    definition,
    items: visible?.items ?? null,
    total: visible?.total ?? 0,
    stale: visible !== null && stale,
    loading,
    error,
    hasMore,
    loadMore,
    reload,
  };
}
