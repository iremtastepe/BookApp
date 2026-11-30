// Oturum bilgisini cihazin guvenli deposunda (iOS Keychain) saklar.
// Tek anahtar altinda JSON: token + kullanici bilgisi (yaklasik 400-500 bayt).
//
// Not: expo-secure-store web'de calismaz; bu proje simdilik yalnizca telefon (Expo Go) hedefliyor.
// Herhangi bir okuma/yazma hatasi uygulamayi cokertmez: oturum yokmus gibi davranilir.

import * as SecureStore from 'expo-secure-store';

import type { AuthResponse } from '../api/types';

// SecureStore anahtarlari yalnizca harf, rakam, '.', '-' ve '_' icerebilir.
const SESSION_KEY = 'lunera.session';

export async function loadSession(): Promise<AuthResponse | null> {
  try {
    const raw = await SecureStore.getItemAsync(SESSION_KEY);
    if (!raw) return null;

    const data = JSON.parse(raw) as Partial<AuthResponse>;
    if (
      typeof data.token !== 'string' ||
      typeof data.userId !== 'number' ||
      typeof data.username !== 'string' ||
      typeof data.email !== 'string'
    ) {
      return null;
    }
    return data as AuthResponse;
  } catch {
    return null;
  }
}

export async function saveSession(session: AuthResponse): Promise<void> {
  // Yazma basarisiz olursa oturum yalnizca uygulama acik kaldigi surece gecerli olur.
  try {
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(session));
  } catch {}
}

export async function clearSession(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SESSION_KEY);
  } catch {}
}
