// Takvim gunu (saat dilimi olmayan) tarih islemleri.
//
// Neden ayri bir tur: JS Date bir ANDIR; toISOString() / UTC'ye cevirme, Turkiye'de gece 00:00-03:00 arasi
// secilen gunu bir gun geri kaydirir. Bu yuzden tarihler { year, month, day } olarak tutulur, Date'e yalnizca
// tarih secici icin cevrilir ve YEREL (cihaz) alanlariyla geri okunur. Backend de ayni { year, month, day }
// bicimini bekler (CompletionDateDto) ve gunu degistirmeden saklar.

import { AddableStatus, type DateParts, type PartialDateParts, ReadingStatus } from '../api/types';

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

export const monthNameTr = (month: number) => MONTHS_TR[month - 1];

// Kismi tarih: "3 Mayıs 2023" | "Mayıs 2023" | "2023". Bilinmeyen bilesen asla uydurulmaz.
export type PartialDate = PartialDateParts;

export function formatPartialDateTr(date: PartialDate): string {
  if (date.month === undefined) return `${date.year}`;
  if (date.day === undefined) return `${MONTHS_TR[date.month - 1]} ${date.year}`;
  return formatDateTr({ year: date.year, month: date.month, day: date.day });
}

export const daysInMonth = (year: number, month: number) => new Date(year, month, 0).getDate();

// Kismi bir tarihin KAPSADIGI son gun (yalnizca ust sinir hesabi icin; kaydedilmez).
export function endOfPeriod(date: PartialDate): LocalDate {
  const month = date.month ?? 12;
  return { year: date.year, month, day: date.day ?? daysInMonth(date.year, month) };
}

// Kismi bir tarihin KAPSADIGI ilk gun (yalnizca alt sinir hesabi icin; kaydedilmez).
export function startOfPeriod(date: PartialDate): LocalDate {
  return { year: date.year, month: date.month ?? 1, day: date.day ?? 1 };
}

// ---------------------------------------------------------------------------------------------
// Kitap ekleme tarih kurallari (backend: DateValidator + UserBookService ile ayni)
// ---------------------------------------------------------------------------------------------

// Kitap eklerken secilen tarih bilgileri. Yalnizca ilgili durumlarda kullanilir:
//   Okuma Listem       : tarih yok
//   Okuyorum           : baslangic (tam / ay-yil / yil) veya bilinmiyor
//   Okudum             : bitis (tam / ay-yil / yil) VEYA bilinmiyor (biri zorunlu); baslangic istege bagli
//   Yarim Biraktim     : baslangic istege bagli (tam / ay-yil / yil)
export type AddDates = {
  startedDate?: PartialDate | null;
  // true: kullanici baslangic tarihini bilmiyor (startedDate bos olmali).
  startedUnknown?: boolean;
  finishedDate?: PartialDate | null;
  finishedUnknown?: boolean;
};

export type AddDateKind = 'none' | 'reading' | 'read' | 'dnf';

// Durumdan bagimsiz tek tek tarih kontrolu: gecerli takvim gunu, 2000'den once degil, gelecekte degil.
// (Backend UTC bugunun 1 gun ilerisine kadar hosgoru gosterir; yerel bugun her zaman bu sinirin icindedir,
// istemci daha siki davranir.)
export function validateSingleDate(date: LocalDate, label: string, now: Date = new Date()): string | null {
  if (!isValidCalendarDate(date)) return `${label} geçerli bir tarih değil.`;
  if (date.year < MIN_YEAR) return `${label} ${MIN_YEAR} yılından önce olamaz.`;
  if (compareDates(date, todayLocal(now)) > 0) return `Gelecekteki bir tarih ${label.toLowerCase()} olarak girilemez.`;
  return null;
}

// Kismi bitis tarihi kontrolu (backend ValidateCompletionDate ile ayni kurallar).
export function validateFinishedDate(date: PartialDate, now: Date = new Date()): string | null {
  const today = todayLocal(now);
  if (!Number.isInteger(date.year) || date.year < MIN_YEAR) return `Bitiş yılı ${MIN_YEAR} yılından önce olamaz.`;
  if (date.year > today.year) return 'Gelecekteki bir yıl bitiş tarihi olarak girilemez.';
  if (date.month === undefined) {
    return date.day === undefined ? null : 'Gün belirtildiğinde ay da belirtilmelidir.';
  }
  if (date.month < 1 || date.month > 12) return 'Ay 1 ile 12 arasında olmalıdır.';
  if (date.year === today.year && date.month > today.month) {
    return 'Gelecekteki bir ay bitiş tarihi olarak girilemez.';
  }
  if (date.day === undefined) return null;
  return validateSingleDate({ year: date.year, month: date.month, day: date.day }, 'Bitiş tarihi', now);
}

// Kismi baslangic tarihi kontrolu (backend ValidateStartDate ile ayni kurallar). Gelecek siniri yerel bugundur
// (backend UTC bugunun 1 gun ilerisine kadar hosgoru gosterir; istemci daha siki davranir).
export function validateStartedDate(date: PartialDate, now: Date = new Date()): string | null {
  const today = todayLocal(now);
  if (!Number.isInteger(date.year) || date.year < MIN_YEAR) return `Başlangıç yılı ${MIN_YEAR} yılından önce olamaz.`;
  if (date.year > today.year) return 'Gelecekteki bir yıl başlangıç tarihi olarak girilemez.';
  if (date.month === undefined) {
    return date.day === undefined ? null : 'Gün belirtildiğinde ay da belirtilmelidir.';
  }
  if (date.month < 1 || date.month > 12) return 'Ay 1 ile 12 arasında olmalıdır.';
  if (date.year === today.year && date.month > today.month) {
    return 'Gelecekteki bir ay başlangıç tarihi olarak girilemez.';
  }
  if (date.day === undefined) return null;
  return validateSingleDate({ year: date.year, month: date.month, day: date.day }, 'Başlangıç tarihi', now);
}

// Backend IsStartedAfterFinished ile ayni: yalnizca KESIN kanitlanabilen celiski. Karsilastirma iki tarihin
// ORTAK bilinen hassasiyetinde yapilir; baslangic 2023 + bitis Mayis 2023 celiski degildir (baslangic Ocak-
// Mayis 2023 olabilir), baslangic 2024 + bitis 2023 celiskidir.
export function isStartAfterFinish(start: PartialDate, finish: PartialDate): boolean {
  if (start.year !== finish.year) return start.year > finish.year;
  if (start.month === undefined || finish.month === undefined) return false;
  if (start.month !== finish.month) return start.month > finish.month;
  if (start.day === undefined || finish.day === undefined) return false;
  return start.day > finish.day;
}

// Secilen duruma gore tarihleri dogrular; gecerliyse null, degilse kullaniciya gosterilecek mesaj doner.
export function validateAddDates(kind: AddDateKind, dates: AddDates, now: Date = new Date()): string | null {
  if (kind === 'none') return null;

  const started = dates.startedDate ?? null;
  const finished = dates.finishedDate ?? null;

  if (dates.startedUnknown === true && started !== null) {
    return 'Başlangıç tarihi ile "bilmiyorum" aynı anda seçilemez.';
  }

  if (started !== null) {
    const problem = validateStartedDate(started, now);
    if (problem !== null) return problem;
  }

  if (kind !== 'read') return null;

  // Okudum: bitis ya secilmeli ya da "bilmiyorum" isaretlenmeli (backend zorunlu tutuyor).
  if (dates.finishedUnknown === true && finished !== null) {
    return 'Bitiş tarihi ile "bilmiyorum" aynı anda seçilemez.';
  }
  if (dates.finishedUnknown !== true && finished === null) {
    return 'Bitiş tarihini seç veya "Bilmiyorum" seçeneğini işaretle.';
  }

  if (finished !== null) {
    const problem = validateFinishedDate(finished, now);
    if (problem !== null) return problem;

    if (started !== null && isStartAfterFinish(started, finished)) {
      return 'Bitiş tarihi başlangıç tarihinden önce olamaz.';
    }
  }

  return null;
}

// ---------------------------------------------------------------------------------------------
// Kitap ekleme ekraninin tarih durumu (state). Ekran bunu useState ile tutar; kurallar burada, saf
// fonksiyonlar olarak durur ki ekrandaki GERCEK state (yalnizca API govdesi degil) test edilebilsin.
// ---------------------------------------------------------------------------------------------
//
// Her tarih alani bir DateChoice'tir: BILINMIYOR bayragi + secili HASSASIYET + bilinen BILESENLER (parts).
//   - Kullanici tek bir secim sayfasindan gun, ay-yil veya yalnizca yil secer; hassasiyet secimle birlikte gelir
//     (onceden hassasiyet secmek gerekmez). Secim yalnizca BILINEN bilesenleri yazar: yil -> {year};
//     ay-yil -> {year, month}; gun -> {year, month, day}. Eksik bilesen asla uydurulmaz.
//   - "Bilmiyorum" anahtari acilip kapaninca onceki secim (parts + hassasiyet) korunur ve geri gelir.
//   - Durum DEGISTIGINDE butun tarih durumu o durumun varsayilanina sifirlanir.

export type DatePrecision = 'day' | 'month' | 'year';

export type DateParts3 = { year?: number; month?: number; day?: number };

export type DateChoice = { unknown: boolean; precision: DatePrecision; parts: DateParts3 };

export type AddDateState = { start: DateChoice; finish: DateChoice };

const emptyChoice = (): DateChoice => ({ unknown: false, precision: 'day', parts: {} });
const choiceOf = (date: LocalDate): DateChoice => ({ unknown: false, precision: 'day', parts: { ...date } });

// Bir durum secildiginde gecerli varsayilanlar:
//   Okuyorum -> baslangic bugun; Okudum -> bitis bugun, baslangic BOS (istege bagli, "bilmiyorum" isaretli DEGIL);
//   Yarim Biraktim / Okuma Listem -> bos.
export function defaultAddDateState(status: AddableStatus, now: Date = new Date()): AddDateState {
  return {
    start: status === ReadingStatus.Reading ? choiceOf(todayLocal(now)) : emptyChoice(),
    finish: status === ReadingStatus.Read ? choiceOf(todayLocal(now)) : emptyChoice(),
  };
}

// Kullanici baska bir durum sectiginde yeni state; ayni durum tekrar secilirse state degismez.
export function selectAddStatus(
  state: AddDateState,
  current: AddableStatus | null,
  next: AddableStatus,
  now: Date = new Date(),
): AddDateState {
  return next === current ? state : defaultAddDateState(next, now);
}

// Secili hassasiyette TAMAMLANMIS deger; eksik bilesen varsa veya bilinmiyorsa null.
export function choiceValue(choice: DateChoice): PartialDate | null {
  if (choice.unknown) return null;
  const { year, month, day } = choice.parts;
  switch (choice.precision) {
    case 'year':
      return year === undefined ? null : { year };
    case 'month':
      return year === undefined || month === undefined ? null : { year, month };
    case 'day':
      return year === undefined || month === undefined || day === undefined ? null : { year, month, day };
  }
}

export const choiceFullDate = (choice: DateChoice): LocalDate | null => {
  const value = choice.precision === 'day' ? choiceValue(choice) : null;
  return value ? (value as LocalDate) : null;
};

export const setUnknown = (choice: DateChoice, unknown: boolean): DateChoice => ({ ...choice, unknown });

// Secici sayfasindan gelen secimler: hassasiyet de birlikte ayarlanir; "bilmiyorum" kapanir.
export const pickDay = (choice: DateChoice, date: LocalDate): DateChoice => ({
  unknown: false,
  precision: 'day',
  parts: { ...date },
});

export const pickMonth = (choice: DateChoice, year: number, month: number): DateChoice => ({
  unknown: false,
  precision: 'month',
  parts: { year, month },
});

export const pickYear = (choice: DateChoice, year: number): DateChoice => ({
  unknown: false,
  precision: 'year',
  parts: { year },
});

// Secimi PartialDate olarak uygular (secici sayfasinin onPick'i).
export function pickPartial(choice: DateChoice, value: PartialDate): DateChoice {
  if (value.month === undefined) return pickYear(choice, value.year);
  if (value.day === undefined) return pickMonth(choice, value.year, value.month);
  return pickDay(choice, { year: value.year, month: value.month, day: value.day });
}

// Secili duruma gore API'ye gidecek tarih secimleri. Diger durumlarin tarihleri ASLA dahil edilmez.
export function addDatesFor(state: AddDateState, status: AddableStatus): AddDates {
  if (
    status !== ReadingStatus.Reading &&
    status !== ReadingStatus.Read &&
    status !== ReadingStatus.DidNotFinish
  ) {
    return {};
  }

  const startedUnknown = state.start.unknown;
  const dates: AddDates = { startedDate: choiceValue(state.start), startedUnknown };

  if (status === ReadingStatus.Read) {
    dates.finishedUnknown = state.finish.unknown;
    dates.finishedDate = choiceValue(state.finish);
  }
  return dates;
}

// Secici sinirlari. Bitis: baslangictan once olamaz, bugunden sonra olamaz.
// Kismi baslangicta alt sinir baslangic doneminin ILK gunudur (ayni donemdeki bitis celiski sayilmaz).
export function finishBounds(start: PartialDate | null, now: Date = new Date()): { min: LocalDate; max: LocalDate } {
  return { min: start ? startOfPeriod(start) : { year: MIN_YEAR, month: 1, day: 1 }, max: todayLocal(now) };
}

// Baslangic: bitisten sonra olamaz (bitisin kapsadigi son gun), bugunden sonra olamaz.
export function startBounds(
  finish: PartialDate | null,
  now: Date = new Date(),
): { min: LocalDate; max: LocalDate } {
  const today = todayLocal(now);
  const end = finish ? endOfPeriod(finish) : today;
  return { min: { year: MIN_YEAR, month: 1, day: 1 }, max: compareDates(end, today) < 0 ? end : today };
}
