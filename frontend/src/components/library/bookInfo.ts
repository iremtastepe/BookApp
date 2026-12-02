// Raf ve liste gorunumunun ortak kullandigi kucuk metin / renk yardimcilari.

import { ReadingStatus, readingStatusLabels, UserBookDto } from '../../api/types';
import { statusColors } from '../../theme/colors';

export function statusInfo(status: ReadingStatus): { label: string; accent: string } {
  return { label: readingStatusLabels[status], accent: statusColors[status] };
}

// Favori, puan ve yorum yalnizca "Okudum" durumundaki kitapta gosterilir.
export const isActiveFavorite = (book: UserBookDto) => book.status === ReadingStatus.Read && book.isFavorite;
export const activeRating = (book: UserBookDto) => (book.status === ReadingStatus.Read ? book.rating : null);

// "114 / 184 sayfa". Sayfa bilgisi eksikse elimizdeki kadari gosterilir.
export function pageText(book: UserBookDto): string | null {
  if (book.currentPage !== null && book.pageCount !== null) return `${book.currentPage} / ${book.pageCount} sayfa`;
  if (book.currentPage !== null) return `${book.currentPage}. sayfa`;
  if (book.pageCount !== null) return `${book.pageCount} sayfa`;
  return null;
}

export const formatRating = (rating: number) => String(rating).replace('.', ',');

export function bookLabel(book: UserBookDto): string {
  const parts = [book.title, book.author, statusInfo(book.status).label];
  if (isActiveFavorite(book)) parts.push('favori');
  return parts.join(', ');
}
