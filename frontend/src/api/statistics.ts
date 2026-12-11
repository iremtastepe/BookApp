// Istatistikler ekraninin API cagrilari ve kucuk hesaplari.

import { api } from './client';
import { MonthlyStatisticsDto, OverviewStatisticsDto, RatingBucketDto } from './types';

export { fetchOverview } from './home';
export { fetchYearly } from './goals';

// Secilen yilin ozeti: durumlar o yil eklenenler, okuma bilgileri o yil bitirilenler.
export const fetchYearOverview = (year: number) =>
  api.get<OverviewStatisticsDto>(`/api/Statistics/overview?year=${year}`);

export const fetchMonthlyStats = (year: number, month: number) =>
  api.get<MonthlyStatisticsDto>(`/api/Statistics/monthly?year=${year}&month=${month}`);

// Uzun ay adlari ("Aralık 2026" basliklari icin).
export const monthNameTr = (month: number) =>
  ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][month - 1];

// Puan dagilimindan ortalama ve puanli kitap sayisi. Puanli kitap yoksa average null.
export function ratingSummary(buckets: RatingBucketDto[]): { average: number | null; rated: number } {
  const rated = buckets.reduce((sum, b) => sum + b.count, 0);
  if (rated === 0) return { average: null, rated: 0 };
  const total = buckets.reduce((sum, b) => sum + b.rating * b.count, 0);
  return { average: total / rated, rated };
}

// 4.5 -> "4,5"; tam sayilar "4" diye yazilir.
export const formatRating = (value: number) =>
  (Math.round(value * 10) / 10).toLocaleString('tr-TR', { maximumFractionDigits: 1 });
