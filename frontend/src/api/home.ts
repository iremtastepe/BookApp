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

// "Son Bitirdiklerim"de gosterilecek kitap sayisi.
export const HOME_FINISHED_LIMIT = 4;

// Bitis tarihine gore karsilastirma degeri (yil, ay, gun); bilinmeyen bilesen en eski sayilir.
const finishedKey = (b: UserBookDto) => (b.finishedYear ?? 0) * 10000 + (b.finishedMonth ?? 0) * 100 + (b.finishedDay ?? 0);

// Son bitirilen kitaplar. Backend bitis tarihine gore siralayamadigi icin okunan kitaplarin bir sayfasi alinir
// ve burada bitis tarihine (esitlikte eklenme tarihine) gore siralanir.
export async function fetchRecentlyFinished(): Promise<UserBookDto[]> {
  const page = await api.get<PagedResponse<UserBookDto>>(`/api/Library?status=${ReadingStatus.Read}&pageSize=50`);
  return [...page.items]
    .sort((a, b) => finishedKey(b) - finishedKey(a) || b.addedAt.localeCompare(a.addedAt))
    .slice(0, HOME_FINISHED_LIMIT);
}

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
