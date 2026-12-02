// Kitap yonetim ekraninin tek kayit cagrilari. Her yazma istegi guncel kaydi dondurur.
// Durum, baslangic tarihi ve puan/yorum cagrilari api/books.ts icindedir (ekleme akisiyla ortak).
// Hatalar: 400 dogrulama, 404 kayit yok, 409 arsivli veya kayit bu arada degismis.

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

export const getLibraryItem = (id: number) => api.get<UserBookDto>(`/api/Library/${id}`);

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
