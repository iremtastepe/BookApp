// Kitap yonetim ekraninin saf (arayuzden bagimsiz) kurallari. Backend UserBookService ile ayni olmalidir.

import { ReadingStatus, UserBookDto } from '../api/types';
import { choiceValue, DateChoice, formatPartialDateTr, PartialDate } from './dates';

export const MAX_PAGE_COUNT = 10000;

export function partialFrom(year: number | null, month: number | null, day: number | null): PartialDate | null {
  if (year === null) return null;
  return {
    year,
    ...(month !== null ? { month } : {}),
    ...(month !== null && day !== null ? { day } : {}),
  };
}

export const startedOf = (book: UserBookDto) => partialFrom(book.startedYear, book.startedMonth, book.startedDay);
export const finishedOf = (book: UserBookDto) => partialFrom(book.finishedYear, book.finishedMonth, book.finishedDay);

// Kayitli tarihten secici durumu. emptyIsUnknown: tarih yoksa "Bilmiyorum" gosterilir (Okudum'un bitis tarihi).
export function choiceFromDate(date: PartialDate | null, emptyIsUnknown = false): DateChoice {
  if (date === null) return { unknown: emptyIsUnknown, precision: 'day', parts: {} };
  const precision = date.month === undefined ? 'year' : date.day === undefined ? 'month' : 'day';
  return { unknown: false, precision, parts: { ...date } };
}

const sameDate = (a: PartialDate | null, b: PartialDate | null) =>
  a?.year === b?.year && a?.month === b?.month && a?.day === b?.day;

// Secimin kaydedilecek hali; kayitli tarihten farksizsa null.
export function dateChange(saved: PartialDate | null, choice: DateChoice): PartialDate | 'unknown' | null {
  if (choice.unknown) return saved === null ? null : 'unknown';
  const value = choiceValue(choice);
  return value === null || sameDate(saved, value) ? null : value;
}

// Sayfa kutusu: bos = temizle (null), gecerli tam sayi = deger, digerleri hata mesaji.
export function parsePage(text: string, min: number, max: number): { value: number | null } | { error: string } {
  const trimmed = text.trim();
  if (trimmed === '') return { value: null };
  if (!/^\d+$/.test(trimmed)) return { error: 'Yalnızca rakam gir.' };
  const value = Number(trimmed);
  if (value < min || value > max) return { error: `${min} ile ${max} arasında bir sayı gir.` };
  return { value };
}

// "120 / 320 sayfa, %38". Toplam sayfa bilinmiyorsa yuzde gosterilmez.
export function progressText(book: UserBookDto): string {
  const { currentPage, pageCount, progressPercentage } = book;
  if (pageCount !== null && currentPage !== null) {
    const percent = progressPercentage === null ? '' : `, %${Math.round(progressPercentage)}`;
    return `${currentPage} / ${pageCount} sayfa${percent}`;
  }
  if (currentPage !== null) return `${currentPage}. sayfa · toplam sayfa bilinmiyor`;
  if (pageCount !== null) return `Okunan sayfa girilmedi · ${pageCount} sayfa`;
  return 'Sayfa bilgisi girilmedi';
}

// Durum degisince SILINECEK veya UZERINE YAZILACAK veriler (backend ApplyStatusChange). Bos liste: onay gerekmez.
// Favori, puan ve yorum hicbir gecişte silinmez, bu yuzden listede yer almaz.
export function statusChangeLosses(book: UserBookDto, next: ReadingStatus): string[] {
  if (next === book.status) return [];

  const losses: string[] = [];
  const started = startedOf(book);
  const finished = finishedOf(book);
  const page = book.currentPage ?? 0;
  const backToList = next === ReadingStatus.NotStarted || next === ReadingStatus.NextUp;

  if (next !== ReadingStatus.Read && finished !== null) {
    losses.push(`Bitiş tarihi (${formatPartialDateTr(finished)}) silinir.`);
  }
  if (backToList && started !== null) {
    losses.push(`Başlangıç tarihi (${formatPartialDateTr(started)}) silinir.`);
  }
  if (next !== ReadingStatus.DidNotFinish && book.didNotFinishAt !== null) {
    losses.push('Yarım bırakma tarihi silinir.');
  }
  if (book.status === ReadingStatus.Read && page > 0) {
    if (next === ReadingStatus.DidNotFinish) losses.push(`Okunan sayfa (${page}) boşaltılır.`);
    else losses.push(`Okunan sayfa (${page}) sıfırlanır.`);
  }
  if (next === ReadingStatus.Read && page > 0 && book.pageCount !== null && page !== book.pageCount) {
    losses.push(`Okunan sayfa ${page} yerine ${book.pageCount} olur.`);
  }

  return losses;
}

export const hasStoredOpinion = (book: UserBookDto) => book.isFavorite || book.rating !== null || !!book.review;
