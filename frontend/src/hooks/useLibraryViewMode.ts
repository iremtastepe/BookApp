// Kitaplik gorunumu tercihi (raf / vitrin / liste). Cihazda saklanir; varsayilan raf gorunumudur.
//
// Telefonda expo-secure-store kullanilir (projede zaten var, ek paket gerekmez). SecureStore web'de
// desteklenmedigi icin web'de localStorage kullanilir. Okuma/yazma hatasi uygulamayi etkilemez.

import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

export type LibraryViewMode = 'shelf' | 'grid' | 'list';

const VIEW_KEY = 'lunera.libraryView';

async function readViewMode(): Promise<LibraryViewMode> {
  try {
    const value =
      Platform.OS === 'web' ? globalThis.localStorage?.getItem(VIEW_KEY) : await SecureStore.getItemAsync(VIEW_KEY);
    return value === 'list' || value === 'grid' ? value : 'shelf';
  } catch {
    return 'shelf';
  }
}

async function writeViewMode(mode: LibraryViewMode): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(VIEW_KEY, mode);
    else await SecureStore.setItemAsync(VIEW_KEY, mode);
  } catch {}
}

// mode null: kayitli tercih henuz okunmadi (yanlis gorunum bir an gorunmesin diye ekran bekler).
export function useLibraryViewMode() {
  const [mode, setMode] = useState<LibraryViewMode | null>(null);

  useEffect(() => {
    let cancelled = false;
    void readViewMode().then((stored) => {
      if (!cancelled) setMode((current) => current ?? stored);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function changeMode(next: LibraryViewMode) {
    setMode(next);
    void writeViewMode(next);
  }

  return { mode, changeMode };
}
