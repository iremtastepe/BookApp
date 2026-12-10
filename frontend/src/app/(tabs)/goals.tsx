import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../../api/ApiError';
import { fetchOverview } from '../../api/home';
import { fetchGoal, fetchMonthBooks, fetchYearly, MIN_GOAL_YEAR } from '../../api/goals';
import { AnnualReadingGoalDto, MonthlyReadSummaryDto, OverviewStatisticsDto, YearlyStatisticsDto } from '../../api/types';
import { GoalMonthly } from '../../components/goals/GoalMonthly';
import { countIn, GoalOverview, monthIndex, YearMonth } from '../../components/goals/GoalOverview';
import { GoalYearly } from '../../components/goals/GoalYearly';
import { GoalTabs } from '../../components/goals/parts';
import { colors, fonts } from '../../theme/colors';
import { titleSizes } from '../../theme/tokens';

type Tab = 'overview' | 'monthly' | 'yearly';
const tabs: { key: Tab; label: string }[] = [
  { key: 'overview', label: 'Genel Bakış' },
  { key: 'monthly', label: 'Aylık Hedef' },
  { key: 'yearly', label: 'Yıllık Hedef' },
];

const MIN_INDEX = MIN_GOAL_YEAR * 12;
const message = (e: unknown) => (e instanceof ApiError ? e.message : 'Veriler yüklenemedi.');

// Hedeflerim: Genel Bakış (yillik hedef, sayilar, aylik grafik), Aylık Hedef (secilen ay ve o ay bitenler) ve
// Yıllık Hedef (secilen yil, hedefi duzenleme, 12 aylik grafik). Aylik hedef yillik hedefin 12'de biridir.
// Baska ekrandan hedef karti acik gelmek icin: /goals?edit=<zaman>
export default function GoalsScreen() {
  const params = useLocalSearchParams<{ edit?: string }>();
  const today = new Date();
  const now: YearMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };

  const [tab, setTab] = useState<Tab>('overview');
  const [month, setMonth] = useState<YearMonth>(now);
  const [year, setYear] = useState(now.year);

  const [overview, setOverview] = useState<OverviewStatisticsDto | null>(null);
  const [goals, setGoals] = useState<Record<number, AnnualReadingGoalDto>>({});
  const [yearly, setYearly] = useState<Record<number, YearlyStatisticsDto>>({});
  const [monthBooks, setMonthBooks] = useState<{ key: number; data: MonthlyReadSummaryDto } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [monthError, setMonthError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Ana Sayfa'daki "Hedefi Düzenle" ile gelindiginde Yıllık Hedef sekmesi bu yille acilir (hedef karti orada).
  const [seenEdit, setSeenEdit] = useState<string | undefined>(undefined);
  // Hedef degistirme karti hangi yil icin acik (Yıllık Hedef sekmesi). Baska yila gecince kapanir.
  const [editingYear, setEditingYear] = useState<number | null>(null);
  if (params.edit !== undefined && params.edit !== seenEdit) {
    setSeenEdit(params.edit);
    setTab('yearly');
    setYear(now.year);
    setEditingYear(now.year);
  }

  // Yuklenmis yillar (tekrar istek atmamak icin).
  const loaded = useRef(new Set<number>());

  const loadYear = useCallback(async (y: number, force = false) => {
    if (!force && loaded.current.has(y)) return;
    loaded.current.add(y);
    try {
      const [g, s] = await Promise.all([fetchGoal(y), fetchYearly(y)]);
      setGoals((prev) => ({ ...prev, [y]: g }));
      setYearly((prev) => ({ ...prev, [y]: s }));
    } catch (e) {
      loaded.current.delete(y);
      setError(message(e));
    }
  }, []);

  const loadMonthBooks = useCallback(async (m: YearMonth) => {
    const key = monthIndex(m);
    setMonthError(null);
    try {
      const data = await fetchMonthBooks(m.year, m.month);
      setMonthBooks({ key, data });
    } catch (e) {
      setMonthError(message(e));
    }
  }, []);

  const loadOverview = useCallback(async () => {
    try {
      setOverview(await fetchOverview());
    } catch (e) {
      setError(message(e));
    }
  }, []);

  // Ekran her acildiginda guncel veriler (baska ekranda kitap bitirilmis olabilir).
  const refreshAll = useCallback(async () => {
    setError(null);
    const years = new Set([now.year, month.year, month.year - 1, year]);
    await Promise.all([loadOverview(), ...[...years].filter((y) => y >= MIN_GOAL_YEAR).map((y) => loadYear(y, true))]);
    if (tab === 'monthly') await loadMonthBooks(month);
    // Yalnizca odaklanmada calisir; secim degisiklikleri asagidaki effect ile yuklenir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadOverview, loadYear, loadMonthBooks]);

  useFocusEffect(
    useCallback(() => {
      void refreshAll();
    }, [refreshAll]),
  );

  // Secim degisince eksik veriler yuklenir (yuklenmis yillar tekrar istenmez).
  function selectMonth(m: YearMonth) {
    setMonth(m);
    void loadYear(m.year);
    if (m.year - 1 >= MIN_GOAL_YEAR) void loadYear(m.year - 1);
    if (tab === 'monthly') void loadMonthBooks(m);
  }

  function selectYear(y: number) {
    setYear(y);
    void loadYear(y);
  }

  function selectTab(t: Tab) {
    setTab(t);
    if (t === 'monthly') void loadMonthBooks(month);
  }

  async function handleRefresh() {
    setRefreshing(true);
    await refreshAll();
    setRefreshing(false);
  }

  function handleSaved(saved: AnnualReadingGoalDto) {
    setGoals((prev) => ({ ...prev, [saved.year]: saved }));
  }

  const books = monthBooks !== null && monthBooks.key === monthIndex(month) ? monthBooks.data : null;
  // Hedef belirleme karti Yıllık Hedef sekmesindedir.
  function openGoalEditor(y: number) {
    selectYear(y);
    setTab('yearly');
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
        <Text style={styles.title}>Hedeflerim</Text>
        <GoalTabs tabs={tabs} value={tab} onChange={selectTab} />

        {error !== null ? (
          <Pressable onPress={handleRefresh} accessibilityRole="button" style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retry}>Tekrar dene →</Text>
          </Pressable>
        ) : null}

        {tab === 'overview' ? (
          <GoalOverview
            goals={goals}
            overview={overview}
            yearly={yearly}
            month={month}
            now={now}
            minIndex={MIN_INDEX}
            onMonth={selectMonth}
            onOpenYearly={() => openGoalEditor(now.year)}
            onSaved={handleSaved}
          />
        ) : null}

        {tab === 'monthly' ? (
          <GoalMonthly
            month={month}
            now={now}
            minIndex={MIN_INDEX}
            annualTarget={goals[month.year]?.targetBooks ?? null}
            count={countIn(yearly, month)}
            books={books}
            error={monthError}
            onRetry={() => void loadMonthBooks(month)}
            onMonth={selectMonth}
            onOpenBook={(id) => router.push({ pathname: '/library-book', params: { id: String(id) } })}
            onSetGoal={() => openGoalEditor(month.year)}
          />
        ) : null}

        {tab === 'yearly' ? (
          <GoalYearly
            year={year}
            now={now}
            goal={goals[year] ?? null}
            yearly={yearly[year] ?? null}
            onYear={selectYear}
            onSaved={handleSaved}
            editorOpen={editingYear === year}
            onEditor={(open) => setEditingYear(open ? year : null)}
          />
        ) : null}
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, gap: 14 },
  title: { ...titleSizes.screenTitle, color: colors.primary },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 14,
    backgroundColor: '#F6E7E4',
  },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },
});
