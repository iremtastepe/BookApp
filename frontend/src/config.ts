// Uygulama ayarlari.
//
// API adresi sirasiyla sunlardan alinir:
//   1) EXPO_PUBLIC_API_URL ortam degiskeni (frontend/.env.local dosyasina yazilabilir; git'e girmez)
//   2) Asagidaki varsayilan: bilgisayarin yerel Wi-Fi IP'si + backend portu
//
// Not: Expo, process.env.EXPO_PUBLIC_* ifadesini yalnizca bu sekilde, nokta ile yazilirsa degistirir.
// Bilgisayarin IP'si degisirse buradaki varsayilani veya .env.local'i guncelle.
const DEFAULT_API_URL = 'http://192.168.1.9:5268';

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? DEFAULT_API_URL).replace(/\/+$/, '');

// Sunucu bu sureden uzun yanit vermezse istek iptal edilir.
export const REQUEST_TIMEOUT_MS = 15000;
