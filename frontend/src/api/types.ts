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

export const readingStatusLabels: Record<ReadingStatus, string> = {
  [ReadingStatus.NotStarted]: 'Okumadım',
  [ReadingStatus.Reading]: 'Okuyorum',
  [ReadingStatus.NextUp]: 'Sırada',
  [ReadingStatus.Read]: 'Okudum',
  [ReadingStatus.DidNotFinish]: 'Bıraktım',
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
  coverImageUrl: string | null;
  status: ReadingStatus;
  isFavorite: boolean;
  rating: number | null;
  review: string | null;
  currentPage: number | null;
  progressPercentage: number | null;
  startedAt: string | null;
  finishedYear: number | null;
  finishedMonth: number | null;
  finishedDay: number | null;
  finishedDate: string | null;
  startedDate: string | null;
  addedAt: string;
  didNotFinishAt: string | null;
  archivedAt: string | null;
  pageCount: number | null;
};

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
  finishedYear: number | null;
  finishedMonth: number | null;
  finishedDay: number | null;
  archivedAt: string | null;
};

export type RatingBucketDto = {
  rating: number;
  count: number;
};

export type OverviewStatisticsDto = {
  totalBooks: number; // arsivdeki kitaplar dahil
  statusCounts: StatusCountDto[]; // 5 durumun hepsi her zaman listelenir
  favoriteCount: number;
  topAuthors: NameCountDto[];
  topGenres: NameCountDto[];
  genreMissingCount: number;
  topRatedBooks: RatedBookDto[];
  ratingDistribution: RatingBucketDto[];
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
