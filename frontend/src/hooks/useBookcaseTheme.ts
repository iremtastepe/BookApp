// Kitaplik rengi tercihi. Gorunum tercihi gibi cihazda saklanir (telefonda expo-secure-store, web'de
// localStorage); okuma/yazma hatasi uygulamayi etkilemez, varsayilan Ceviz'dir.

import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { defaultWoodTheme, woodTheme, WoodTheme, WoodThemeId } from '../theme/woodThemes';

const THEME_KEY = 'lunera.bookcaseTheme';

async function readTheme(): Promise<string | null> {
  try {
    return Platform.OS === 'web' ? (globalThis.localStorage?.getItem(THEME_KEY) ?? null) : await SecureStore.getItemAsync(THEME_KEY);
  } catch {
    return null;
  }
}

async function writeTheme(id: WoodThemeId): Promise<void> {
  try {
    if (Platform.OS === 'web') globalThis.localStorage?.setItem(THEME_KEY, id);
    else await SecureStore.setItemAsync(THEME_KEY, id);
  } catch {}
}

// Secim butun ekranlarda ortaktir: Kitapligim'da renk degisince Ana Sayfa'daki raf da hemen o renge doner.
let current: WoodTheme | null = null;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function publish(theme: WoodTheme) {
  current = theme;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Kayitli secim ilk abonede bir kez okunur.
  loading ??= readTheme().then((stored) => {
    // Okuma surerken kullanici renk sectiyse onun secimi gecerli kalir.
    if (current === null) publish(stored !== null ? woodTheme(stored) : defaultWoodTheme);
  });
  return () => {
    listeners.delete(listener);
  };
}

const getSnapshot = () => current ?? defaultWoodTheme;

export function useBookcaseTheme() {
  const theme = useSyncExternalStore(subscribe, getSnapshot);

  function changeTheme(id: WoodThemeId) {
    publish(woodTheme(id));
    void writeTheme(id);
  }

  return { theme, changeTheme };
}
