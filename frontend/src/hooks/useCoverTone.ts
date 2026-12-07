// Kitap kapaginin sirt renkleri. Ilk istekte arka planda hesaplanir; o sirada undefined doner.

import { useEffect, useSyncExternalStore } from 'react';

import { API_BASE_URL } from '../config';
import { getTone, requestTone, subscribeTones, ToneState, tonesVersion } from '../utils/coverTones';

// Kullanicinin yukledigi kapaklar "/covers/..." diye goreli adresle gelir.
export function resolveCoverUrl(uri: string | null): string | null {
  if (!uri) return null;
  return uri.startsWith('/') ? `${API_BASE_URL}${uri}` : uri;
}

export function useCoverTone(uri: string | null): ToneState {
  const source = resolveCoverUrl(uri);
  useSyncExternalStore(subscribeTones, tonesVersion, tonesVersion);
  const tone = getTone(source);

  useEffect(() => {
    if (source !== null && tone === undefined) requestTone(source);
  }, [source, tone]);

  return tone;
}
