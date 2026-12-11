// Giris yapmis kullanicinin kendi hesabi (Profil ekrani). Backend: /api/Account.
// Yanlis sifre 400 doner (401 oturumu kapatirdi); mesajlar Turkce gelir.

import { api } from './client';
import type { AuthResponse } from './types';

export type AccountProfileDto = {
  userId: number;
  username: string;
  email: string;
  createdAt: string; // ISO (UTC)
};

export const fetchAccount = () => api.get<AccountProfileDto>('/api/Account/me');

// Kullanici adi ve e-posta token icinde de tasindigi icin yeni oturum doner.
export const changeUsername = (username: string) => api.put<AuthResponse>('/api/Account/username', { username });

export const changeEmail = (email: string, currentPassword: string) =>
  api.put<AuthResponse>('/api/Account/email', { email, currentPassword });

// Sifre degisince diger cihazlardaki oturumlar kapanir; bu cihaz icin yeni oturum doner.
export const changePassword = (currentPassword: string, newPassword: string, confirmPassword: string) =>
  api.put<AuthResponse>('/api/Account/password', { currentPassword, newPassword, confirmPassword });

// Hesabi ve tum kayitlarini kalici olarak siler. Govdede sifre tasidigi icin POST.
export const deleteAccount = (password: string) => api.post<void>('/api/Account/delete', { password });

// "Mart 2026" gibi uyelik baslangici.
export function memberSince(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
}
