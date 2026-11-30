// Takvim gunu (saat dilimi olmayan) tarih islemleri.
//
// Neden ayri bir tur: JS Date bir ANDIR; toISOString() / UTC'ye cevirme, Turkiye'de gece 00:00-03:00 arasi
// secilen gunu bir gun geri kaydirir. Bu yuzden tarihler { year, month, day } olarak tutulur, Date'e yalnizca
// tarih secici icin cevrilir ve YEREL (cihaz) alanlariyla geri okunur. Backend de ayni { year, month, day }
// bicimini bekler (CompletionDateDto) ve gunu degistirmeden saklar.

import type { DateParts } from '../api/types';

// API'deki { year, month, day } ile aynı şekil.
export type LocalDate = DateParts;

// Backend'in kabul ettigi en kucuk yil (DateValidator.MinYear).
export const MIN_YEAR = 2000;

const MONTHS_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];

// Cihazin yerel takvim gunu ("bugun" kullanicinin gordugu gundur).
export function todayLocal(now: Date = new Date()): LocalDate {
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}

// Sunucunun UTC takvim gunu. Okuyorum'a gecerken sunucu baslangic tarihini "su an" (UTC) olarak atar;
// kullanicinin sectigi yerel gun bundan farkliysa (Turkiye'de 00:00-03:00) ayrica baslangic tarihi gonderilir.
export function todayUtc(now: Date = new Date()): LocalDate {
  return { year: now.getUTCFullYear(), month: now.getUTCMonth() + 1, day: now.getUTCDate() };
}

// Tarih seciciye verilecek Date: yerel OGLE 12:00. Gece yarisi yerine ogle secilir ki saat dilimi veya
// yaz saati kaymalari gunu degistirmesin.
export function toJsDate(date: LocalDate): Date {
  return new Date(date.year, date.month - 1, date.day, 12, 0, 0, 0);
}

// Tarih secicinin dondurdugu Date'ten yerel takvim gunu. UTC alanlari KULLANILMAZ.
export function fromJsDate(date: Date): LocalDate {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

export function compareDates(a: LocalDate, b: LocalDate): number {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

export function isSameDate(a: LocalDate, b: LocalDate): boolean {
  return compareDates(a, b) === 0;
}

export function isValidCalendarDate(date: LocalDate): boolean {
  const { year, month, day } = date;
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  if (month < 1 || month > 12 || day < 1) return false;
  return day <= new Date(year, month, 0).getDate();
}

// "5 Aralık 2026"
export function formatDateTr(date: LocalDate): string {
  return `${date.day} ${MONTHS_TR[date.month - 1]} ${date.year}`;
}

// ---------------------------------------------------------------------------------------------
// Kitap ekleme tarih kurallari (backend: DateValidator + UserBookService ile ayni)
// ---------------------------------------------------------------------------------------------

// Kitap eklerken secilen tarih bilgileri. Yalnizca ilgili durumlarda kullanilir:
//   NotStarted, NextUp : tarih yok
//   Reading            : startedDate (varsayilan bugun)
//   Read               : startedDate (istege bagli) + finishedDate VEYA finishedUnknown (biri zorunlu)
export type AddDates = {
  startedDate?: LocalDate | null;
  finishedDate?: LocalDate | null;
  finishedUnknown?: boolean;
};

// Durumdan bagimsiz tek tek tarih kontrolu: gecerli takvim gunu, 2000'den once degil, gelecekte degil.
// (Backend UTC bugunun 1 gun ilerisine kadar hosgoru gosterir; yerel bugun her zaman bu sinirin icindedir,
// istemci daha siki davranir.)
export function validateSingleDate(date: LocalDate, label: string, now: Date = new Date()): string | null {
  if (!isValidCalendarDate(date)) return `${label} geçerli bir tarih değil.`;
  if (date.year < MIN_YEAR) return `${label} ${MIN_YEAR} yılından önce olamaz.`;
  if (compareDates(date, todayLocal(now)) > 0) return `Gelecekteki bir tarih ${label.toLowerCase()} olarak girilemez.`;
  return null;
}

// Secilen duruma gore tarihleri dogrular; gecerliyse null, degilse kullaniciya gosterilecek mesaj doner.
// `isRead`: durum Okudum mu, `isReading`: durum Okuyorum mu.
export function validateAddDates(
  kind: 'none' | 'reading' | 'read',
  dates: AddDates,
  now: Date = new Date(),
): string | null {
  if (kind === 'none') return null;

  const started = dates.startedDate ?? null;
  const finished = dates.finishedDate ?? null;

  if (kind === 'reading') {
    if (started === null) return null; // sunucu "simdi"yi atar
    return validateSingleDate(started, 'Başlangıç tarihi', now);
  }

  // Okudum: bitis tarihi ya secilmeli ya da "hatirlamiyorum" isaretlenmeli (backend zorunlu tutuyor).
  if (dates.finishedUnknown === true && finished !== null) {
    return 'Bitiş tarihi ile "hatırlamıyorum" aynı anda seçilemez.';
  }
  if (dates.finishedUnknown !== true && finished === null) {
    return 'Bitiş tarihini seç veya "Bitiş tarihini hatırlamıyorum" de.';
  }

  if (started !== null) {
    const problem = validateSingleDate(started, 'Başlangıç tarihi', now);
    if (problem !== null) return problem;
  }

  if (finished !== null) {
    const problem = validateSingleDate(finished, 'Bitiş tarihi', now);
    if (problem !== null) return problem;

    if (started !== null && compareDates(finished, started) < 0) {
      return 'Bitiş tarihi başlangıç tarihinden önce olamaz.';
    }
  }

  return null;
}
