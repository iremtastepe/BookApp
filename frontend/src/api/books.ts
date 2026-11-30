// Kitap arama, manuel kitap olusturma ve kitapliga ekleme cagrilari.

import { isSameDate, LocalDate, todayUtc, validateAddDates } from '../utils/dates';
import { ApiError } from './ApiError';
import { api } from './client';
import {
  AddableStatus,
  AddToLibraryRequest,
  BookResponse,
  BookSearchResponse,
  BookSearchResult,
  CreateBookRequest,
  ReadingStatus,
  UpdateStartedDateRequest,
  UpdateStatusRequest,
  UserBookDto,
} from './types';

// ---------------------------------------------------------------------------------------------
// Arama
// ---------------------------------------------------------------------------------------------

// ISBN ile kitap bul. Katalogda yoksa backend Google Books / Open Library'den getirip katalaga da kaydeder.
// Hatalar: 400 gecersiz ISBN, 404 bulunamadi, 503 dis servisler kapali, 429 cok fazla istek.
export const searchByIsbn = (isbn: string) =>
  api.get<BookResponse>(`/api/Books/search-by-isbn?isbn=${encodeURIComponent(isbn.trim())}`);

// Baslik / yazar ile arama: once kendi katalogumuz, sonra Google Books ve Open Library.
// Hicbir kayit olusturmaz; ISBN'siz sonuclar gelmez. Hatalar: 400 (en az 2 karakter), 429, 503.
export const searchOnline = (query: string) =>
  api.get<BookSearchResponse>(`/api/Books/search-online?query=${encodeURIComponent(query.trim())}`);

// Katalogdaki tek kitap (detay ekrani icin). Hatalar: 404.
export const getBook = (id: number) => api.get<BookResponse>(`/api/Books/${id}`);

// Arama sonucundan kitabin katalog id'sini verir. Kitap zaten katalogdaysa ag istegi yapmaz; degilse
// ISBN ile katalaga alir (search-by-isbn kaydi olusturur) ve onun id'sini dondurur.
export async function resolveBookId(result: BookSearchResult): Promise<number> {
  if (result.inCatalog && result.bookId !== null) return result.bookId;
  return (await searchByIsbn(result.isbn)).id;
}

// Manuel kitap olustur (ortak kataloga eklenir). Hatalar: 400 dogrulama, 409 ISBN zaten kayitli, 429.
export const createBook = (request: CreateBookRequest) => api.post<BookResponse>('/api/Books', request);

// ---------------------------------------------------------------------------------------------
// Kitaplik istekleri
// ---------------------------------------------------------------------------------------------

// Kataloga ekli bir kitabi kullanicinin kitapligina ekler; durum her zaman NotStarted baslar.
// Hatalar: 404 kitap yok, 409 zaten kitaplikta veya arsivde.
export const addToLibrary = (bookId: number) =>
  api.post<UserBookDto>('/api/Library', { bookId } satisfies AddToLibraryRequest);

// Okuma durumunu degistirir. Okudum (Read) icin bitis tarihi zorunlu (finishedDate veya finishedDateUnknown).
// extra verilmezse govdede yalnizca status gider.
export const updateStatus = (
  userBookId: number,
  status: ReadingStatus,
  extra?: Pick<UpdateStatusRequest, 'finishedDate' | 'finishedDateUnknown'>,
) =>
  api.put<UserBookDto>(`/api/Library/${userBookId}/status`, {
    status,
    ...extra,
  } satisfies UpdateStatusRequest);

// Baslangic tarihini ayarlar (Okuyorum / Okudum / Biraktim). Tam tarih sart, gelecekte olamaz.
export const updateStartedDate = (userBookId: number, startedDate: LocalDate) =>
  api.put<UserBookDto>(`/api/Library/${userBookId}/started-date`, {
    startedDate,
  } satisfies UpdateStartedDateRequest);

// ---------------------------------------------------------------------------------------------
// Tarihli ve kaldigi yerden devam edebilen ekleme
// ---------------------------------------------------------------------------------------------
//
// Bir kitabi eklemek en fazla UC ayri istektir ve her biri ayri basarisiz olabilir:
//   1) 'add'         POST /api/Library                    kitabi kitapliga ekler (durum: Okumadim)
//   2) 'status'      PUT  /api/Library/{id}/status        durumu (ve Okudum icin bitis tarihini) ayarlar
//   3) 'startedDate' PUT  /api/Library/{id}/started-date  baslangic tarihini ayarlar
// Sira onemlidir: baslangic tarihi yalnizca Okuyorum/Okudum durumunda girilebilir (once durum), Okudum'da
// baslangic bitisten sonra olamaz (bitis durumla birlikte kaydedilir).
//
// 1. adim basariliysa kitap kitapliktadir. Sonraki adimlar basarisiz olursa PartialAddError firlatilir ve
// icindeki `progress` ile addBookWithDetails yeniden cagrilir: tamamlanan adimlar (ozellikle 'add') TEKRAR
// YAPILMAZ, islem kaldigi adimdan devam eder; boylece ayni kitap iki kez eklenmeye calisilmaz.

export type AddStep = 'add' | 'status' | 'startedDate';

// Kullanicinin kitap eklerken sectigi bilgiler.
//   NotStarted, NextUp : yalnizca durum
//   Reading            : startedDate (bos birakilirsa sunucu "simdi"yi atar)
//   Read               : finishedDate VEYA finishedUnknown (biri zorunlu); startedDate istege bagli
export type AddDetails = {
  status: AddableStatus;
  startedDate?: LocalDate | null;
  finishedDate?: LocalDate | null;
  finishedUnknown?: boolean;
};

// Islemin nerede kaldigi. Ekran bunu state'te tutar ve PartialAddError.progress ile gunceller.
export type AddProgress = {
  userBook: UserBookDto | null; // 'add' basarili olduktan sonra dolu
  completed: AddStep[];
  // 'status' adimi hangi secimle tamamlandi (tekrar denemede secim degistirilmisse hata verilir).
  appliedStatus: AddableStatus | null;
  appliedFinishedKey: string | null;
};

export const emptyAddProgress = (): AddProgress => ({
  userBook: null,
  completed: [],
  appliedStatus: null,
  appliedFinishedKey: null,
});

// Hangi adimda hata oldugunu kullaniciya anlatan metinler.
const PARTIAL_MESSAGES: Record<Exclude<AddStep, 'add'>, string> = {
  status: 'Kitap kitaplığınıza eklendi ancak okuma durumu güncellenemedi.',
  startedDate: 'Kitap kitaplığınıza eklendi ve okuma durumu kaydedildi ancak başlangıç tarihi kaydedilemedi.',
};

// Kitap kitapliga EKLENDI ama sonraki bir adim (durum veya baslangic tarihi) basarisiz oldu.
// Ekran bu hatayi yakalayip mesaji gosterir, `progress`'i saklar ve kullanici "Tekrar dene" dediginde
// addBookWithDetails'i (ayni bookId, ayni/duzeltilmis details, bu progress ile) yeniden cagirir.
export class PartialAddError extends Error {
  readonly userBook: UserBookDto;
  readonly cause: ApiError;
  readonly failedStep: Exclude<AddStep, 'add'>;
  readonly progress: AddProgress;

  constructor(
    userBook: UserBookDto,
    cause: ApiError,
    failedStep: Exclude<AddStep, 'add'> = 'status',
    progress: AddProgress = { ...emptyAddProgress(), userBook, completed: ['add'] },
  ) {
    super(PARTIAL_MESSAGES[failedStep]);
    this.name = 'PartialAddError';
    this.userBook = userBook;
    this.cause = cause;
    this.failedStep = failedStep;
    this.progress = progress;
  }
}

function finishedKey(details: AddDetails): string {
  if (details.finishedUnknown === true) return 'unknown';
  const d = details.finishedDate;
  return d ? `${d.year}-${d.month}-${d.day}` : 'none';
}

// Secime gore yapilacak istek adimlari (sirali).
export function planAddSteps(details: AddDetails, now: Date = new Date()): AddStep[] {
  const steps: AddStep[] = ['add'];

  if (details.status !== ReadingStatus.NotStarted) {
    steps.push('status');
  }

  const started = details.startedDate ?? null;

  // Okuyorum: sunucu baslangici "simdi" (UTC) yapar. Kullanicinin sectigi yerel gun UTC gunune esitse
  // ayrica istek gerekmez; farkliysa (ornegin Turkiye'de 00:00-03:00) secilen gun acikca gonderilir.
  // Okudum: baslangic girilmisse gonderilir.
  if (details.status === ReadingStatus.Reading && started !== null && !isSameDate(started, todayUtc(now))) {
    steps.push('startedDate');
  }
  if (details.status === ReadingStatus.Read && started !== null) {
    steps.push('startedDate');
  }

  return steps;
}

function dateKind(status: AddableStatus): 'none' | 'reading' | 'read' {
  if (status === ReadingStatus.Reading) return 'reading';
  if (status === ReadingStatus.Read) return 'read';
  return 'none';
}

// Istemci tarafi dogrulama (backend kurallariyla ayni). Gecerliyse null, degilse kullaniciya mesaj.
export function validateAddDetails(details: AddDetails, now: Date = new Date()): string | null {
  return validateAddDates(dateKind(details.status), details, now);
}

function toApiError(e: unknown): ApiError {
  return e instanceof ApiError ? e : new ApiError(0, 'Beklenmeyen bir hata oluştu.');
}

// Kitabi kitapliga ekler, durumunu ve tarihlerini ayarlar. `progress` verilirse tamamlanan adimlar atlanir.
//   - Dogrulama hatasi veya 'add' adiminda hata: duz ApiError (kitap eklenmemistir; 409 ise zaten kitapliktadir).
//   - 'add' sonrasi bir adimda hata: PartialAddError (kitap kitapliktadir, progress ile devam edilir).
export async function addBookWithDetails(
  bookId: number,
  details: AddDetails,
  progress: AddProgress = emptyAddProgress(),
  now: Date = new Date(),
): Promise<UserBookDto> {
  const problem = validateAddDetails(details, now);
  if (problem !== null) throw new ApiError(400, problem);

  // Durum adimi tamamlandiktan sonra secim degistirilemez: tekrar denemede sessizce yok sayilirsa
  // kullanici bir sey secip baska bir sey kaydedilmis olurdu. Ekran bu alanlari kilitlemelidir.
  if (
    progress.completed.includes('status') &&
    (progress.appliedStatus !== details.status || progress.appliedFinishedKey !== finishedKey(details))
  ) {
    throw new Error('Kaydedilen okuma durumu veya bitiş tarihi tekrar denemede değiştirilemez.');
  }

  const steps = planAddSteps(details, now);
  const completed = [...progress.completed];
  let userBook = progress.userBook;
  let appliedStatus = progress.appliedStatus;
  let appliedFinishedKey = progress.appliedFinishedKey;

  for (const step of steps) {
    if (completed.includes(step)) continue;

    try {
      if (step === 'add') {
        userBook = await addToLibrary(bookId);
      } else if (step === 'status') {
        const extra =
          details.status === ReadingStatus.Read
            ? details.finishedUnknown === true
              ? { finishedDateUnknown: true }
              : { finishedDate: details.finishedDate! }
            : undefined;
        userBook = await updateStatus(userBook!.id, details.status, extra);
        appliedStatus = details.status;
        appliedFinishedKey = finishedKey(details);
      } else {
        userBook = await updateStartedDate(userBook!.id, details.startedDate!);
      }
    } catch (e) {
      // Kitap henuz eklenmediyse (ilk adim) duz hata; eklendiyse kismi basari.
      if (step === 'add') throw e;

      throw new PartialAddError(userBook!, toApiError(e), step, {
        userBook,
        completed,
        appliedStatus,
        appliedFinishedKey,
      });
    }

    completed.push(step);
  }

  return userBook!;
}

// Yalnizca durumla ekleme (tarihsiz kisa yol). Okudum icin bitis tarihi gerektiginden addBookWithDetails kullanilmali.
export const addBookToLibrary = (bookId: number, status: AddableStatus) => addBookWithDetails(bookId, { status });
