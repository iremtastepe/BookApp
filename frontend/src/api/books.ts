// Kitap arama, manuel kitap olusturma ve kitaplığa ekleme cagrilari.

import { ApiError } from './ApiError';
import { api } from './client';
import {
  AddableStatus,
  AddToLibraryRequest,
  BookResponse,
  CreateBookRequest,
  ReadingStatus,
  UpdateStatusRequest,
  UserBookDto,
} from './types';

// ISBN ile kitap bul. Katalogda yoksa backend Google Books / Open Library'den getirip katalaga da kaydeder.
// Hatalar: 400 gecersiz ISBN, 404 bulunamadi, 503 dis servisler kapali, 429 cok fazla istek.
export const searchByIsbn = (isbn: string) =>
  api.get<BookResponse>(`/api/Books/search-by-isbn?isbn=${encodeURIComponent(isbn.trim())}`);

// Manuel kitap olustur (ortak kataloga eklenir). Hatalar: 400 dogrulama, 409 ISBN zaten kayitli, 429.
export const createBook = (request: CreateBookRequest) => api.post<BookResponse>('/api/Books', request);

// Kataloga ekli bir kitabi kullanicinin kitapligina ekler; durum her zaman NotStarted baslar.
// Hatalar: 404 kitap yok, 409 zaten kitaplikta veya arsivde.
export const addToLibrary = (bookId: number) =>
  api.post<UserBookDto>('/api/Library', { bookId } satisfies AddToLibraryRequest);

export const updateStatus = (userBookId: number, status: ReadingStatus) =>
  api.put<UserBookDto>(`/api/Library/${userBookId}/status`, { status } satisfies UpdateStatusRequest);

// Kitap kitapliga EKLENDI ama istenen okuma durumu ayarlanamadi (iki cagrili akisin ikinci adimi basarisiz).
// Ekran bu hatayi yakalayip "kitap eklendi, durum guncellenemedi" gostermeli; kullanici tekrar denediginde
// addBookToLibrary DEGIL, updateStatus(error.userBook.id, status) cagrilmali (yoksa 409 alinir).
export class PartialAddError extends Error {
  readonly userBook: UserBookDto;
  readonly cause: ApiError;

  constructor(userBook: UserBookDto, cause: ApiError) {
    super('Kitap kitaplığına eklendi ancak okuma durumu güncellenemedi.');
    this.name = 'PartialAddError';
    this.userBook = userBook;
    this.cause = cause;
  }
}

// Kitabi kitapliga ekler ve gerekirse durumunu ayarlar.
//   - Durum NotStarted ise tek cagri (POST /api/Library).
//   - Aksi halde POST ardindan PUT /status. PUT basarisiz olursa PartialAddError firlatir.
//   - POST basarisiz olursa ApiError (kitap eklenmemistir; 409 ise zaten kitapliktadir).
export async function addBookToLibrary(bookId: number, status: AddableStatus): Promise<UserBookDto> {
  const added = await addToLibrary(bookId);
  if (status === ReadingStatus.NotStarted) return added;

  try {
    return await updateStatus(added.id, status);
  } catch (e) {
    if (e instanceof ApiError) throw new PartialAddError(added, e);
    throw e;
  }
}
