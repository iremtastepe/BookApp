// Kitaplik rengi tercihi. Gorunum tercihi gibi cihazda saklanir (telefonda expo-secure-store, web'de
// localStorage); okuma/yazma hatasi uygulamayi etkilemez, varsayilan Ceviz'dir.

import * as SecureStore from 'expo-secure-store';
import { useEffect, useState } from 'react';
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

export function useBookcaseTheme() {
  const [theme, setTheme] = useState<WoodTheme>(defaultWoodTheme);

  useEffect(() => {
    let cancelled = false;
    void readTheme().then((stored) => {
      if (!cancelled && stored !== null) setTheme(woodTheme(stored));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  function changeTheme(id: WoodThemeId) {
    setTheme(woodTheme(id));
    void writeTheme(id);
  }

  return { theme, changeTheme };
}
