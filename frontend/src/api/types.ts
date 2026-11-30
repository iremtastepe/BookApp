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
