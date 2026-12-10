// Kitap yonetim ekraninin tek kayit cagrilari. Her yazma istegi guncel kaydi dondurur.
// Durum, baslangic tarihi ve puan/yorum cagrilari api/books.ts icindedir (ekleme akisiyla ortak).
// Hatalar: 400 dogrulama, 404 kayit yok, 409 arsivli veya kayit bu arada degismis.

import { File } from 'expo-file-system';

import { LocalDate, PartialDate } from '../utils/dates';
import { partialPayload } from './books';
import { api } from './client';
import {
  SetFavoriteRequest,
  UpdateFinishedDateRequest,
  UpdatePageCountRequest,
  UpdateProgressRequest,
  UserBookDto,
} from './types';

// Kullanicinin kendi kapak fotografi (yalnizca onun kitapliginda gorunur). JPEG / PNG / WebP, en fazla 5 MB.
// Hatalar: 400 gecersiz dosya, 404, 409 arsivli, 429.
export function uploadCover(id: number, photo: { uri: string; mimeType?: string | null; fileName?: string | null }) {
  const form = new FormData();
  // Expo'nun fetch'i React Native'in { uri, name, type } dosya nesnesini desteklemez ("Sunucuya baglanilamadi"
  // gibi gorunen bir hataya duser). Dosya, Blob arayuzunu uygulayan expo-file-system File'i olarak eklenir;
  // sunucu turu dosyanin iceriginden anlar.
  form.append('file', new File(photo.uri) as unknown as Blob, photo.fileName ?? 'kapak.jpg');
  return api.put<UserBookDto>(`/api/Library/${id}/cover`, form);
}

// Kullanicinin fotografini kaldirir; katalog kapagi (varsa) geri gelir.
export const removeCover = (id: number) => api.delete<UserBookDto>(`/api/Library/${id}/cover`);

// Arsive kaldirir / arsivden geri getirir. Durum, ilerleme, tarih, puan ve yorum korunur.
// Hatalar: 404 kayit yok, 409 zaten arsivde / zaten arsivde degil.
export const archiveItem = (id: number) => api.post<UserBookDto>(`/api/Library/${id}/archive`);
export const restoreItem = (id: number) => api.post<UserBookDto>(`/api/Library/${id}/restore`);

export const getLibraryItem =(id: number) => api.get<UserBookDto>(`/api/Library/${id}`);

export const updateProgress = (id: number, currentPage: number | null, localDate: LocalDate) =>
  api.put<UserBookDto>(`/api/Library/${id}/progress`, { currentPage, localDate } satisfies UpdateProgressRequest);

export const updatePageCount = (id: number, pageCount: number | null) =>
  api.put<UserBookDto>(`/api/Library/${id}/page-count`, { pageCount } satisfies UpdatePageCountRequest);

export const setFavorite = (id: number, isFavorite: boolean) =>
  api.put<UserBookDto>(`/api/Library/${id}/favorite`, { isFavorite } satisfies SetFavoriteRequest);

export const updateFinishedDate = (id: number, finished: PartialDate | 'unknown') =>
  api.put<UserBookDto>(
    `/api/Library/${id}/finished-date`,
    (finished === 'unknown'
      ? { finishedDateUnknown: true }
      : { finishedDate: partialPayload(finished) }) satisfies UpdateFinishedDateRequest,
  );
