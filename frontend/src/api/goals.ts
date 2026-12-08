// Hedeflerim ekraninin API cagrilari ve hedef hesaplari.

import { api } from './client';
import { AnnualReadingGoalDto, MonthlyReadSummaryDto, YearlyStatisticsDto } from './types';

// Backend sinirlari (ReadingGoalService ve DateValidator).
export const MIN_TARGET = 1;
export const MAX_TARGET = 1000;
export const MIN_GOAL_YEAR = 2000;
export const maxGoalYear = () => new Date().getFullYear() + 1;

export const fetchGoal = (year: number) => api.get<AnnualReadingGoalDto>(`/api/ReadingGoals/${year}`);

// Hedef yoksa olusturur, varsa gunceller (PUT = upsert). Guncel ozeti dondurur.
export const saveGoal = (year: number, targetBooks: number) =>
  api.put<AnnualReadingGoalDto>(`/api/ReadingGoals/${year}`, { targetBooks });

// Bir yilin 12 ayindaki bitirilen kitap sayilari.
export const fetchYearly = (year: number) => api.get<YearlyStatisticsDto>(`/api/Statistics/yearly?year=${year}`);

// Bir ayda bitirilen kitaplar (en fazla 50).
export const fetchMonthBooks = (year: number, month: number) =>
  api.get<MonthlyReadSummaryDto>(`/api/ReadingGoals/monthly?year=${year}&month=${month}&pageSize=50`);

// Aylik hedef ayrica kaydedilmez: yillik hedefin on ikide biri, yukari yuvarlanir (40 -> 4).
export const monthlyTarget = (annual: number | null) => (annual === null ? null : Math.max(1, Math.ceil(annual / 12)));

// Yuzde, 0-100 arasina sinirli degil (hedef asilinca 100'u gecer); cubuklar kendisi sinirlar.
export const percentOf = (count: number, target: number | null) => (target ? Math.round((count / target) * 100) : 0);

// Hazir hedefler: kullanicinin aklindaki temponun karsiligi.
export const goalPresets = [
  { target: 12, hint: 'Ayda 1' },
  { target: 24, hint: 'Ayda 2' },
  { target: 36, hint: 'Ayda 3' },
  { target: 52, hint: 'Haftada 1' },
  { target: 100, hint: 'Kitap kurdu' },
] as const;

// Bir hedefin aylik/haftalik karsiligi, tam sayiya yuvarlanir: "Ayda yaklaşık 3 kitap".
export function targetPace(target: number): string {
  const perMonth = target / 12;
  if (perMonth >= 4) return `Haftada yaklaşık ${Math.round(target / 52)} kitap`;
  if (perMonth >= 1) return `Ayda yaklaşık ${Math.round(perMonth)} kitap`;
  return `Yaklaşık ${Math.round(12 / target)} ayda 1 kitap`;
}

// Yilin kalan gun sayisi (bugun dahil). Gecmis yil 0, gelecek yil yilin tamami.
export function daysLeftInYear(year: number, now = new Date()): number {
  const day = 24 * 60 * 60 * 1000;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const end = new Date(year + 1, 0, 1).getTime();
  const start = new Date(year, 0, 1).getTime();
  if (year < now.getFullYear()) return 0;
  if (year > now.getFullYear()) return Math.round((end - start) / day);
  return Math.round((end - today) / day);
}

export type GoalStatus = { tone: 'good' | 'neutral' | 'behind'; text: string };

// Hedefin durumu: tamamlandi mi, yil bitti mi, kac gun kaldi?
export function goalStatus(goal: AnnualReadingGoalDto, now = new Date()): GoalStatus | null {
  if (goal.targetBooks === null) return null;
  const remaining = Math.max(0, goal.targetBooks - goal.readBooksCount);
  if (remaining === 0) return { tone: 'good', text: 'Hedefine ulaştın, tebrikler!' };
  if (goal.year < now.getFullYear()) return { tone: 'behind', text: `Bu yılın hedefine ${remaining} kitap kalmıştı.` };
  if (goal.year > now.getFullYear()) return { tone: 'neutral', text: 'Yıl henüz başlamadı.' };
  return { tone: 'neutral', text: `Yılın bitmesine ${daysLeftInYear(goal.year, now)} gün var.` };
}

// Hedefe yetismek icin gereken tempo (yalnizca icinde bulunulan yil, hedef asilmamissa).
// Son iki ayda haftalik, oncesinde aylik gosterilir: "Ayda 31" gibi yaniltici sayilar cikmaz.
export function neededPace(goal: AnnualReadingGoalDto, now = new Date()): { value: string; label: string } | null {
  if (goal.targetBooks === null || goal.year !== now.getFullYear()) return null;
  const remaining = Math.max(0, goal.targetBooks - goal.readBooksCount);
  if (remaining === 0) return null;
  const days = Math.max(1, daysLeftInYear(goal.year, now));
  // Yukari yuvarlanir: hedefe yetismek icin en az bu kadar okumak gerekir.
  if (days <= 62) return { value: String(Math.ceil(remaining / Math.max(1, days / 7))), label: 'Haftada gereken' };
  return { value: String(Math.ceil(remaining / (days / 30.44))), label: 'Ayda gereken' };
}

// Kisa ay adlari (grafik ekseni).
export const shortMonthTr = (month: number) =>
  ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'][month - 1];
