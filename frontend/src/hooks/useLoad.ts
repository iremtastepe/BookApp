// Bir API cagrisini yukler; yukleniyor / hata / veri durumunu tutar.
//
//   const { data, error, loading, reload } = useLoad(fetchOverview);
//
// - Ekran her odaga geldiginde (ilk acilis dahil) otomatik yuklenir.
// - loading: yalnizca henuz hic veri yokken true. Yenilemede eski veri ekranda kalir (titreme olmaz).
// - error: kullaniciya gosterilecek metin. Yenileme basarisiz olursa eski veri de ekranda kalir.
// - reload(): elle yenileme (cekerek yenile, "Tekrar dene"). Bitince Promise cozulur.
// - loader modul seviyesinde sabit bir fonksiyon olmali (ornegin fetchOverview); her render'da
//   yeniden olusturulan bir fonksiyon verilirse ekran surekli yeniden yuklenir.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '../api/ApiError';

export function useLoad<T>(loader: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Ust uste gelen isteklerde yalnizca en son baslatilanin sonucu kullanilir.
  const latestRequest = useRef(0);
  const hasData = useRef(false);

  const reload = useCallback(async () => {
    const requestId = ++latestRequest.current;
    setError(null);
    if (!hasData.current) setLoading(true);

    try {
      const result = await loader();
      if (requestId !== latestRequest.current) return;
      hasData.current = true;
      setData(result);
    } catch (e) {
      if (requestId !== latestRequest.current) return;
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [loader]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  return { data, error, loading, reload };
}
