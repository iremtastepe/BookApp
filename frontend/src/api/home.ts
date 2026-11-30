// Ana Sayfa'nin kullandigi API cagrilari ve kucuk veri yardimcilari.

import { api } from './client';
import {
  AnnualReadingGoalDto,
  OverviewStatisticsDto,
  PagedResponse,
  ReadingStatus,
  UserBookDto,
} from './types';

// Ana Sayfa'da gosterilecek en fazla "su anda okudugum" kitap sayisi.
export const HOME_READING_LIMIT = 2;

export const fetchOverview = () => api.get<OverviewStatisticsDto>('/api/Statistics/overview');

// Eklenme tarihine gore en yeniler (backend varsayilani: AddedAt, Desc). Arsivdekiler gelmez.
export const fetchReadingBooks = () =>
  api.get<PagedResponse<UserBookDto>>(
    `/api/Library?status=${ReadingStatus.Reading}&pageSize=${HOME_READING_LIMIT}`,
  );

export const fetchYearGoal = (year: number) => api.get<AnnualReadingGoalDto>(`/api/ReadingGoals/${year}`);

// Yil cihaz tarihinden alinir. useLoad'a verilebilmesi icin parametresiz sarmalayici.
export const currentYear = () => new Date().getFullYear();
export const fetchCurrentYearGoal = () => fetchYearGoal(currentYear());

// Belirli durumdaki kitap sayisi (backend 5 durumu da her zaman dondurur; yine de eksikse 0).
export function countByStatus(overview: OverviewStatisticsDto, status: ReadingStatus): number {
  return overview.statusCounts.find((s) => s.status === status)?.count ?? 0;
}

// "Okunacak": henuz baslanmamis (NotStarted) + siradaki (NextUp) kitaplar.
export function toReadCount(overview: OverviewStatisticsDto): number {
  return countByStatus(overview, ReadingStatus.NotStarted) + countByStatus(overview, ReadingStatus.NextUp);
}
