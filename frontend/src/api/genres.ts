// Tur listesi ve kullanicinin kitap turunu kaydetme cagrilari.
//
// Liste backend'deki BookApp.Application/Helpers/GenreCatalog.cs ile AYNI sirada ve AYNI yazilista olmalidir:
// backend listede olmayan turu kabul etmez (400).

import { api } from './client';
import { PagedResponse, ReadingStatus, UserBookDto } from './types';

export const GENRES = [
  'Roman',
  'Romantik',
  'Fantastik',
  'Bilim Kurgu',
  'Polisiye',
  'Korku-Gerilim',
  'Klasik',
  'Tarih',
  'Biyografi',
  'Felsefe',
  'Psikoloji',
  'Kişisel Gelişim',
  'Şiir',
  'Deneme',
  'Çocuk',
  'Bilim',
  'Siyaset',
] as const;

export type Genre = (typeof GENRES)[number];

// Kullanicinin bu kitap icin turu. null: kullanicinin secimi kaldirilir, katalogdaki tur (varsa) geri gelir.
// Hatalar: 400 gecersiz tur, 404, 409 arsivli veya kayit bu arada degismis.
export const updateGenre = (id: number, genre: string | null) =>
  api.put<UserBookDto>(`/api/Library/${id}/genre`, { genre });

// Okudugu ama turu (kendi secimi ya da katalogdaki) bos olan kitaplar: istatistikteki "turu bilinmeyen" kitaplar.
export const fetchBooksMissingGenre = () =>
  api.get<PagedResponse<UserBookDto>>(`/api/Library?missingGenre=true&status=${ReadingStatus.Read}&sortBy=Title&sortDir=Asc&pageSize=50`);
