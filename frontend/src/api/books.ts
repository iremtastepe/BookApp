// Kitap arama, manuel kitap olusturma ve kitapliga ekleme cagrilari.

import { AddDateKind, isSameDate, LocalDate, PartialDate, todayUtc, validateAddDates } from '../utils/dates';
import { ApiError } from './ApiError';
import { api } from './client';
import { updateGenre } from './genres';
import {
  AddableStatus,
  AddToLibraryRequest,
  BookResponse,
  BookSearchResponse,
  BookSearchResult,
  CreateBookRequest,
  ReadingStatus,
  UpdateReviewRequest,
  UpdateStartedDateRequest,
  UpdateStatusRequest,
  UserBookDto,
} from './types';

// ---------------------------------------------------------------------------------------------
// Arama
// ---------------------------------------------------------------------------------------------

// ISBN ile kitap bul. Katalogda yoksa backend Google Books / Open Library'den getirip katalaga da kaydeder.
// Hatalar: 400 gecersiz ISBN, 404 bulunamadi, 503 dis servisler kapali, 429 cok fazla istek.
// `cover`: arama sonucunda gorulen kapak. Kitabin kendi kapagi yoksa backend dogrulayip bu kapagi saklar.
export const searchByIsbn = (isbn: string, cover?: string | null) =>
  api.get<BookResponse>(
    `/api/Books/search-by-isbn?isbn=${encodeURIComponent(isbn.trim())}` +
      (cover ? `&cover=${encodeURIComponent(cover)}` : ''),
  );

// Baslik / yazar ile arama: once kendi katalogumuz, sonra Google Books ve Open Library.
// Hicbir kayit olusturmaz; ISBN'siz sonuclar gelmez. Hatalar: 400 (en az 2 karakter), 429, 503.
export const searchOnline = (query: string) =>
  api.get<BookSearchResponse>(`/api/Books/search-online?query=${encodeURIComponent(query.trim())}`);

// Katalogdaki tek kitap (detay ekrani icin). Hatalar: 404.
export const getBook = (id: number) => api.get<BookResponse>(`/api/Books/${id}`);

// Arama sonucundan kitabin katalog id'sini verir. Kitap zaten katalogdaysa ag istegi yapmaz; degilse
// ISBN ile katalaga alir (search-by-isbn kaydi olusturur) ve onun id'sini dondurur. Sonuctaki kapak da
// gonderilir: aramada gorulen kapak (baska baskidan odunc olsa bile) kitapliga eklendiginde de gorunur.
export async function resolveBookId(result: BookSearchResult): Promise<number> {
  if (result.inCatalog && result.bookId !== null && !result.coverImageUrl) return result.bookId;
  return (await searchByIsbn(result.isbn, result.coverImageUrl)).id;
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

// Baslangic tarihini ayarlar (Okuyorum / Okudum / Biraktim). Bilinen hassasiyette (yil | ay-yil | tam tarih)
// kismi tarih veya 'unknown' (baslangic tamamen temizlenir). Bilinmeyen ay/gun ASLA gonderilmez. Gelecekte olamaz.
export const updateStartedDate = (userBookId: number, started: PartialDate | 'unknown') =>
  api.put<UserBookDto>(
    `/api/Library/${userBookId}/started-date`,
    (started === 'unknown'
      ? { startedDateUnknown: true }
      : { startedDate: partialPayload(started) }) satisfies UpdateStartedDateRequest,
  );

// Puan ve/veya yorumu kaydeder (yalnizca Okudum). Yorum bos metinse backend yorumu siler.
// Puan kaldirma backend'de yok (rating null = degistirme). Hatalar: 400 dogrulama, 404, 409 arsivli.
export const updateReviewAndRating = (userBookId: number, request: UpdateReviewRequest) =>
  api.put<UserBookDto>(`/api/Library/${userBookId}/review`, request);

// ---------------------------------------------------------------------------------------------
// Tarihli ve kaldigi yerden devam edebilen ekleme
// ---------------------------------------------------------------------------------------------
//
// Bir kitabi eklemek en fazla UC ayri istektir ve her biri ayri basarisiz olabilir:
//   1) 'add'         POST /api/Library                    kitabi kitapliga ekler (durum: Okumadim)
//   2) 'status'      PUT  /api/Library/{id}/status        durumu (ve Okudum icin bitis tarihini) ayarlar
//   3) 'startedDate' PUT  /api/Library/{id}/started-date  baslangic tarihini ayarlar
//   +  'pageCount'   PUT  /api/Library/{id}/page-count    sayfa sayisi katalogdakinden farkliysa (ekledikten hemen sonra)
//   +  'genre'       PUT  /api/Library/{id}/genre         kullanici katalogdakinden farkli bir tur sectiyse
// Sira onemlidir: baslangic tarihi yalnizca Okuyorum/Okudum durumunda girilebilir (once durum), Okudum'da
// baslangic bitisten sonra olamaz (bitis durumla birlikte kaydedilir).
//
// 1. adim basariliysa kitap kitapliktadir. Sonraki adimlar basarisiz olursa PartialAddError firlatilir ve
// icindeki `progress` ile addBookWithDetails yeniden cagrilir: tamamlanan adimlar (ozellikle 'add') TEKRAR
// YAPILMAZ, islem kaldigi adimdan devam eder; boylece ayni kitap iki kez eklenmeye calisilmaz.

export type AddStep = 'add' | 'pageCount' | 'status' | 'startedDate' | 'review' | 'genre';

// Kullanicinin kitap eklerken sectigi bilgiler.
//   NotStarted, NextUp : yalnizca durum
//   DidNotFinish       : startedDate (tam / ay-yil / yil) istege bagli (bitis tarihi / puan / yorum yok)
//   Reading            : startedDate (tam / ay-yil / yil) VEYA startedUnknown. startedDate bos ve startedUnknown
//                        false ise sunucu "simdi"yi atar. startedUnknown: durumdan SONRA ayri bir istekle
//                        { startedDateUnknown: true } gonderilir ve baslangic tamamen temizlenir.
//   Read               : finishedDate (tam / ay-yil / yil) VEYA finishedUnknown (biri zorunlu); startedDate istege
//                        bagli (startedUnknown Read'de "baslangic girilmedi" ile ayni sey: ek istek yok);
//                        rating / review istege bagli (yalnizca Read'de gonderilir)
export type AddDetails = {
  status: AddableStatus;
  startedDate?: PartialDate | null;
  startedUnknown?: boolean;
  finishedDate?: PartialDate | null;
  finishedUnknown?: boolean;
  rating?: number | null; // 1-5, 0.5 adimli
  review?: string;
  // Kullanicinin sectigi tur; null/undefined: katalogdaki tur gecerli kalir (istek atilmaz).
  genre?: string | null;
  // Kullanicinin nushasinin sayfa sayisi. undefined: katalogdaki sayi kalir (istek atilmaz); null: bilinmiyor.
  pageCount?: number | null;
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
const PARTIAL_MESSAGES: Record<Exclude<AddStep, 'add'> | 'startedDateReading', string> = {
  status: 'Kitap kitaplığınıza eklendi ancak okuma durumu güncellenemedi.',
  startedDate: 'Kitap kitaplığınıza eklendi ve okuma durumu kaydedildi ancak başlangıç tarihi kaydedilemedi.',
  // Okuyorum'da sunucu durum isteğinde başlangıcı "şimdi" olarak atamıştır; seçilen tarih kaydedilemediyse
  // kullanıcıya gerçek durum (bugün görünüyor) söylenir.
  startedDateReading:
    "Kitap 'Okuyorum' olarak eklendi ancak seçtiğiniz başlangıç tarihi kaydedilemedi; şu an başlangıç tarihi bugün görünüyor.",
  review: 'Kitap kitaplığınıza eklendi ve okuma durumu kaydedildi ancak puan veya yorum kaydedilemedi.',
  genre: 'Kitap kitaplığınıza eklendi ancak seçtiğiniz tür kaydedilemedi.',
  pageCount: 'Kitap kitaplığınıza eklendi ancak sayfa sayısı kaydedilemedi.',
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
    message?: string,
  ) {
    super(message ?? PARTIAL_MESSAGES[failedStep]);
    this.name = 'PartialAddError';
    this.userBook = userBook;
    this.cause = cause;
    this.failedStep = failedStep;
    this.progress = progress;
  }
}

// 'status' adiminin hangi secimle yapildigini ozetler (bitis tarihi). Baslangic tarihi ayri bir adimdir
// ('startedDate'); durum kaydedildikten sonra da degistirilip yeniden denenebilir, bu yuzden anahtara girmez.
function finishedKey(details: AddDetails): string {
  if (details.finishedUnknown === true) return 'unknown';
  const d = details.finishedDate;
  return d ? `${d.year}-${d.month ?? ''}-${d.day ?? ''}` : 'none';
}

// Secime gore yapilacak istek adimlari (sirali).
// `currentStatus`: kitap zaten eklenmisse sunucudaki durumu (yeniden deneme). Kitap NotStarted degilse hedef
// NotStarted olsa bile durum istegi gerekir; ayrica Okuyorum'a gecerken sunucu yalnizca NotStarted/NextUp
// kaynaginda baslangici "simdi" yapar (yeniden denemede bu varsayim gecerli degildir).
export function planAddSteps(
  details: AddDetails,
  now: Date = new Date(),
  currentStatus: ReadingStatus | null = null,
): AddStep[] {
  const steps: AddStep[] = ['add'];
  // Sayfa sayisi durumdan ONCE: Okudum'da ilerleme bu sayiya gore tamamlanir.
  if (details.pageCount !== undefined) steps.push('pageCount');
  const serverAssignsNow =
    currentStatus === null || currentStatus === ReadingStatus.NotStarted || currentStatus === ReadingStatus.NextUp;

  if (details.status !== ReadingStatus.NotStarted || !serverAssignsNow) {
    steps.push('status');
  }

  const started = details.status === ReadingStatus.NotStarted ? null : (details.startedDate ?? null);

  // Okuyorum: sunucu baslangici "simdi" (UTC, TAM tarih) yapar.
  //   - "Bilmiyorum": durumdan sonra { startedDateUnknown: true } ile temizlenir.
  //   - Secilen tarih TAM ve sunucunun atayacagi UTC gunune esitse ayrica istek gerekmez; kismi tarih (yil | ay-yil)
  //     veya farkli bir gun (ornegin Turkiye'de 00:00-03:00) acikca gonderilir.
  if (details.status === ReadingStatus.Reading) {
    if (details.startedUnknown === true) {
      steps.push('startedDate');
    } else if (
      started !== null &&
      !(serverAssignsNow && started.month !== undefined && started.day !== undefined && isSameDate(started as LocalDate, todayUtc(now)))
    ) {
      steps.push('startedDate');
    }
  }
  // Okudum ve Yarim Biraktim: baslangic girilmisse gonderilir.
  if (
    (details.status === ReadingStatus.Read || details.status === ReadingStatus.DidNotFinish) &&
    started !== null
  ) {
    steps.push('startedDate');
  }

  // Puan / yorum yalnizca Okudum'da ve en az biri doluysa gonderilir (zorunlu degil).
  if (details.status === ReadingStatus.Read && reviewPayload(details) !== null) {
    steps.push('review');
  }

  // Tur her durumda secilebilir; yalnizca kullanici bir tur sectiyse gonderilir.
  if (details.genre) {
    steps.push('genre');
  }

  return steps;
}

// Gonderilecek puan/yorum; ikisi de bos ise null (istek atilmaz). Bos yorum gonderilmez.
function reviewPayload(details: AddDetails): UpdateReviewRequest | null {
  const review = details.review?.trim() ?? '';
  const rating = details.rating ?? null;
  if (rating === null && review === '') return null;
  return {
    ...(rating !== null ? { rating } : {}),
    ...(review !== '' ? { review } : {}),
  };
}

// Kismi tarih govdesi (bitis ve baslangic): yalnizca bilinen bilesenler gider, bilinmeyenler HIC eklenmez.
export function partialPayload(date: PartialDate): PartialDate {
  return {
    year: date.year,
    ...(date.month !== undefined ? { month: date.month } : {}),
    ...(date.day !== undefined ? { day: date.day } : {}),
  };
}

function dateKind(status: AddableStatus): AddDateKind {
  if (status === ReadingStatus.Reading) return 'reading';
  if (status === ReadingStatus.Read) return 'read';
  if (status === ReadingStatus.DidNotFinish) return 'dnf';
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

  const steps = planAddSteps(details, now, progress.userBook?.status ?? null);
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
              : { finishedDate: partialPayload(details.finishedDate!) }
            : undefined;
        userBook = await updateStatus(userBook!.id, details.status, extra);
        appliedStatus = details.status;
        appliedFinishedKey = finishedKey(details);
      } else if (step === 'pageCount') {
        userBook = await api.put<UserBookDto>(`/api/Library/${userBook!.id}/page-count`, {
          pageCount: details.pageCount ?? null,
        });
      } else if (step === 'genre') {
        userBook = await updateGenre(userBook!.id, details.genre!);
      } else if (step === 'review') {
        userBook = await updateReviewAndRating(userBook!.id, reviewPayload(details)!);
      } else {
        // Okuyorum + "Bilmiyorum": baslangic durum adiminda sunucu tarafindan "simdi" yapilmistir; temizlenir.
        userBook = await updateStartedDate(
          userBook!.id,
          details.startedUnknown === true ? 'unknown' : details.startedDate!,
        );
      }
    } catch (e) {
      // Kitap henuz eklenmediyse (ilk adim) duz hata; eklendiyse kismi basari.
      if (step === 'add') throw e;

      // Okuyorum'da durum kaydedildi (baslangic sunucuda bugune ayarli) ama secilen baslangic kaydedilemediyse
      // kullaniciya gercek durum soylenir. Adim 'startedDate' olarak kalir ve yeniden denenebilir.
      const readingStartFailed = step === 'startedDate' && details.status === ReadingStatus.Reading;

      throw new PartialAddError(
        userBook!,
        toApiError(e),
        step,
        { userBook, completed, appliedStatus, appliedFinishedKey },
        readingStartFailed ? PARTIAL_MESSAGES.startedDateReading : undefined,
      );
    }

    completed.push(step);
  }

  return userBook!;
}

// Yalnizca durumla ekleme (tarihsiz kisa yol). Okudum icin bitis tarihi gerektiginden addBookWithDetails kullanilmali.
export const addBookToLibrary = (bookId: number, status: AddableStatus) => addBookWithDetails(bookId, { status });
