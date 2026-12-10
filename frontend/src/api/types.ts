// Backend DTO'larinin TypeScript karsiliklari.
// Su an yalnizca Auth DTO'lari ve okuma durumu var; digerleri ilgili asamada eklenecek.
// JSON alan adlari backend'de camelCase'e donusur (Email -> email).

// --- Auth (backend: BookApp.Application/DTOs/Auth) ---

export type LoginRequest = {
  email: string;
  password: string;
};

export type RegisterRequest = {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
};

export type AuthResponse = {
  userId: number;
  username: string;
  email: string;
  token: string;
};

// --- Okuma durumu (backend: BookApp.Domain/Enums/ReadingStatus.cs) ---
// Backend enum'u JSON'da sayi olarak doner (0-4); sirasi backend ile ayni olmali.

export const ReadingStatus = {
  NotStarted: 0,
  Reading: 1,
  NextUp: 2,
  Read: 3,
  DidNotFinish: 4,
} as const;

export type ReadingStatus = (typeof ReadingStatus)[keyof typeof ReadingStatus];

// Tek bir kitabin durumu ("Okudum"). Raf / filtre adlari cogul ve api/library.ts'tedir.
export const readingStatusLabels: Record<ReadingStatus, string> = {
  [ReadingStatus.NotStarted]: 'Okumadım',
  [ReadingStatus.Reading]: 'Okuyorum',
  [ReadingStatus.NextUp]: 'Sırada',
  [ReadingStatus.Read]: 'Okudum',
  [ReadingStatus.DidNotFinish]: 'Yarım bıraktım',
};

// Kitap eklerken secilebilen durumlar.
export type AddableStatus =
  | typeof ReadingStatus.NotStarted
  | typeof ReadingStatus.NextUp
  | typeof ReadingStatus.Reading
  | typeof ReadingStatus.Read
  | typeof ReadingStatus.DidNotFinish;

// Backend'in tarih bicimi (CompletionDateDto). Takvim gunu: saat dilimi yoktur, UTC'ye cevrilmez.
export type DateParts = { year: number; month: number; day: number };

// Bitis tarihi kismi olabilir (backend CompletionDateDto): { year }, { year, month } veya { year, month, day }.
// Bilinmeyen bilesenler HIC gonderilmez (null/0 ile doldurulmaz).
export type PartialDateParts = { year: number; month?: number; day?: number };

// --- Ortak katalogdaki kitap (backend: DTOs/Books) ---

export type BookResponse = {
  id: number;
  title: string;
  author: string;
  isbn: string | null; // backend her zaman ISBN-13 olarak saklar
  coverImageUrl: string | null;
  description: string | null;
  pageCount: number | null;
  publishedYear: number | null;
  genre: string | null;
};

// Manuel ekleme. Kapak adresi ve aciklama bu surumde gonderilmez.
// Bos birakilan alanlar hic gonderilmez (undefined); backend bunlari null sayar.
export type CreateBookRequest = {
  title: string;
  author: string;
  isbn?: string;
  pageCount?: number; // 1-10000
  publishedYear?: number; // 1-2100
  genre?: string;
};

// --- Kitaplik istekleri (backend: DTOs/Library) ---

export type AddToLibraryRequest = {
  bookId: number;
};

// PUT /api/Library/{id}/status. Okudum (Read) icin bitis tarihi ZORUNLU: finishedDate veya
// finishedDateUnknown: true (ikisi birden olmaz). Diger durumlarda tarih gonderilirse backend 400 doner.
export type UpdateStatusRequest = {
  status: ReadingStatus;
  finishedDate?: PartialDateParts;
  finishedDateUnknown?: boolean;
};

// PUT /api/Library/{id}/started-date. Yalnizca Okuyorum / Okudum / Biraktim durumunda gecerlidir.
// TAM OLARAK BIRI gonderilir: startedDate (yil | ay-yil | tam tarih; bilinmeyen bilesen eklenmez) VEYA
// startedDateUnknown: true (baslangic tarihi tamamen temizlenir).
export type UpdateStartedDateRequest = {
  startedDate?: PartialDateParts;
  startedDateUnknown?: boolean;
};

// PUT /api/Library/{id}/progress. currentPage her zaman gonderilir (null = ilerlemeyi temizle).
// localDate: son sayfaya ulasilip kitap otomatik "Okudum" olursa bitis tarihi olarak kullanilir.
export type UpdateProgressRequest = {
  currentPage: number | null;
  localDate?: DateParts;
};

// PUT /api/Library/{id}/page-count. Kullanicinin kendi nushasinin sayfa sayisi (1-10000); null = bilinmiyor.
export type UpdatePageCountRequest = {
  pageCount: number | null;
};

// PUT /api/Library/{id}/favorite. Yalnizca "Okudum" durumunda gecerlidir.
export type SetFavoriteRequest = {
  isFavorite: boolean;
};

// PUT /api/Library/{id}/finished-date. Yalnizca "Okudum" durumunda; tam olarak biri gonderilir.
export type UpdateFinishedDateRequest = {
  finishedDate?: PartialDateParts;
  finishedDateUnknown?: boolean;
};

// --- Cevrimici kitap arama (backend: GET /api/Books/search-online) ---

export type BookSearchResult = {
  isbn: string; // her zaman gecerli ISBN-13
  title: string;
  author: string;
  coverImageUrl: string | null;
  publishedYear: number | null;
  pageCount: number | null;
  genre: string | null;
  inCatalog: boolean; // true: kitap zaten ortak katalogda, bookId dolu
  bookId: number | null;
};

export type BookSearchResponse = {
  items: BookSearchResult[];
  externalUnavailable: boolean; // true: Google Books/Open Library yanit vermedi, sonuclar yalnizca katalogdan
};

// --- Sayfalama (backend: DTOs/Books/PagedResponse.cs) ---

export type PagedResponse<T> = {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
};

// --- Kullanicinin kitabi (backend: DTOs/Library/UserBookDto.cs) ---
// Tarihler ISO metni olarak gelir. DateOnly alanlari "2026-11-20" bicimindedir.
// currentPage / progressPercentage / pageCount sayfa bilgisi bilinmiyorsa null olur.

export type UserBookDto = {
  id: number; // UserBook kaydinin id'si (katalogdaki kitap id'si degil: bookId)
  bookId: number;
  title: string;
  author: string;
  coverImageUrl: string | null; // kullanicinin fotografi varsa o ("/covers/..."), yoksa katalog kapagi
  hasCustomCover: boolean; // kapak kullanicinin kendi fotografi mi
  status: ReadingStatus;
  isFavorite: boolean;
  rating: number | null;
  review: string | null;
  currentPage: number | null;
  progressPercentage: number | null;
  startedAt: string | null; // eski alan: yalnizca TAM tarihte dolu
  startedYear: number | null;
  startedMonth: number | null;
  startedDay: number | null;
  finishedYear: number | null;
  finishedMonth: number | null;
  finishedDay: number | null;
  finishedDate: string | null;
  startedDate: string | null;
  addedAt: string;
  didNotFinishAt: string | null;
  archivedAt: string | null;
  pageCount: number | null;
  genre: string | null; // gecerli tur: kullanicinin secimi, yoksa katalogdaki tur
  hasCustomGenre: boolean; // tur kullanicinin kendi secimi mi
};

// --- Kitaplik listeleme (backend: DTOs/Library/LibraryQuery.cs) ---
// Sorgu parametresi olarak enum ADI gonderilir.

export type LibrarySortBy = 'AddedAt' | 'Title' | 'Rating';
export type LibrarySortDirection = 'Asc' | 'Desc';

// --- Istatistikler (backend: DTOs/Statistics) ---

export type StatusCountDto = {
  status: ReadingStatus;
  statusName: string;
  count: number;
};

export type NameCountDto = {
  name: string;
  count: number;
};

export type RatedBookDto = {
  userBookId: number;
  bookId: number;
  title: string;
  author: string;
  coverImageUrl: string | null;
  rating: number;
  genre: string | null;
  finishedYear: number | null;
  finishedMonth: number | null;
  finishedDay: number | null;
  archivedAt: string | null;
};

export type RatingBucketDto = {
  rating: number;
  count: number;
};

// GET /api/Statistics/yearly?year=2026. months her zaman 12 satirdir (month: 1-12).
export type MonthCountDto = { month: number; count: number };

export type YearlyStatisticsDto = {
  year: number;
  years: { year: number; count: number }[];
  months: MonthCountDto[];
  unknownMonthCount: number; // yili bilinen ama ayi bilinmeyen
  undatedReadCount: number;
};

// GET /api/ReadingGoals/monthly?year=2026&month=10 ("Bu Ay Okuduklarım")
export type MonthlyReadBookDto = {
  userBookId: number;
  bookId: number;
  title: string;
  author: string;
  coverImageUrl: string | null;
  finishedYear: number | null;
  finishedMonth: number | null;
  finishedDay: number | null;
  rating: number | null;
  review: string | null;
  pageCount: number | null;
  archivedAt: string | null;
};

export type MonthlyReadSummaryDto = {
  year: number;
  month: number;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  books: MonthlyReadBookDto[];
};

export type OverviewStatisticsDto = {
  year: number | null; // null: tum zamanlar; dolu: o yil (toplam/durum: o yil eklenenler, okuma bilgileri: o yil bitirilenler)
  readCount: number; // bitirilen kitap sayisi (yil verilirse o yil); arsivdeki okunmuslar dahil
  totalBooks: number; // arsivdeki kitaplar dahil
  statusCounts: StatusCountDto[]; // 5 durumun hepsi her zaman listelenir
  favoriteCount: number;
  topAuthors: NameCountDto[];
  topGenres: NameCountDto[];
  genreMissingCount: number;
  topRatedBooks: RatedBookDto[];
  ratingDistribution: RatingBucketDto[];
};

// GET /api/Statistics/monthly?year=2026&month=10. Ayin tamamlanma tarihine gore analizi.
// topAuthors/topGenres: esit liderlerin hepsi. highest/lowest: en yuksek/en dusuk puani paylasan kitaplarin hepsi;
// tek puanli bir ayda iki liste ayni kitabi icerir.
export type MonthlyStatisticsDto = {
  year: number;
  month: number;
  completedCount: number;
  topAuthors: NameCountDto[];
  topGenres: NameCountDto[];
  highestRatedBooks: RatedBookDto[];
  lowestRatedBooks: RatedBookDto[];
};

// --- Yillik okuma hedefi (backend: DTOs/Goals/AnnualReadingGoalDto.cs) ---
// Hedef belirlenmemisse targetBooks, percentage ve remainingBooks null gelir.

export type AnnualReadingGoalDto = {
  year: number;
  targetBooks: number | null;
  readBooksCount: number;
  percentage: number | null; // hedef asildiginda 100'un ustune cikabilir
  remainingBooks: number | null;
  totalReadBooks: number;
};

// PUT /api/Library/{id}/review. Yalnizca Okudum durumunda gecerli; en az biri dolu olmali.
// rating: 1-5, 0.5 adimli. review: en fazla 2000 karakter; bos metin yorumu siler.
// NOT: Backend rating'i null'a ceviremez (null = "degistirme"), yani puan kaldirma desteklenmiyor.
export type UpdateReviewRequest = {
  rating?: number;
  review?: string;
};
