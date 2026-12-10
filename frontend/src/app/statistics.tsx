// Istatistikler: Ana Sayfa'daki "İstatistikler" kisayolundan acilir. Backend'deki uc istatistik ucunun hepsini gosterir:
//  - /api/Statistics/overview: ozet sayilar, durum dagilimi, en cok okunan yazar/turler, en sevilen kitaplar, puan dagilimi
//  - /api/Statistics/monthly: secilen ayin ozeti
//  - /api/Statistics/yearly: yillara gore okunan kitaplar

import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { fetchMonthBooks, MIN_GOAL_YEAR } from '../api/goals';
import { fetchMonthlyStats, fetchOverview, fetchYearly, formatRating, ratingSummary } from '../api/statistics';
import { MonthlyReadBookDto, MonthlyStatisticsDto, ReadingStatus } from '../api/types';
import { BackButton } from '../components/BackButton';
import { monthIndex, YearMonth } from '../components/goals/GoalOverview';
import { MonthSummary } from '../components/stats/MonthSummary';
import {
  RatingDistribution,
  StatusBreakdown,
  SummaryTile,
  TopNames,
  TopRatedBooks,
  YearsCard,
} from '../components/stats/StatsCards';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';

const MIN_INDEX = MIN_GOAL_YEAR * 12;

// Yillik karsilastirma yildan bagimsizdir (years tum yillari icerir); bu yil istenir.
const fetchYears = () => fetchYearly(new Date().getFullYear());

export default function StatisticsScreen() {
  const today = new Date();
  const now: YearMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };


  const overview = useLoad(fetchOverview);
  const yearly = useLoad(fetchYears);

  const [month, setMonth] = useState<YearMonth>(now);
  const [monthly, setMonthly] = useState<{ key: number; data: MonthlyStatisticsDto; books: MonthlyReadBookDto[] } | null>(null);
  const [monthError, setMonthError] = useState<string | null>(null);

  const loadMonth = useCallback(async (m: YearMonth) => {
    setMonthError(null);
    try {
      const [data, list] = await Promise.all([fetchMonthlyStats(m.year, m.month), fetchMonthBooks(m.year, m.month)]);
      setMonthly({ key: monthIndex(m), data, books: list.books });
    } catch (e) {
      setMonthError(e instanceof ApiError ? e.message : 'Ay özeti yüklenemedi.');
    }
  }, []);

  // Ilk acilista bu ayin ozeti.
  const [started, setStarted] = useState(false);
  if (!started) {
    setStarted(true);
    void loadMonth(now);
  }

  function selectMonth(m: YearMonth) {
    setMonth(m);
    void loadMonth(m);
  }

  const [refreshing, setRefreshing] = useState(false);
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([overview.reload(), yearly.reload(), loadMonth(month)]);
    setRefreshing(false);
  }

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const o = overview.data;
  const read = o?.statusCounts.find((s) => s.status === ReadingStatus.Read)?.count ?? 0;
  const rating = o ? ratingSummary(o.ratingDistribution) : { average: null, rated: 0 };
  const current = monthly !== null && monthly.key === monthIndex(month) ? monthly : null;
  const error = overview.error ?? yearly.error;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
        <View style={styles.header}>
          <BackButton onPress={goBack} />
          <View style={styles.headerText}>
            <Text style={styles.title}>İstatistikler</Text>
            <Text style={styles.subtitle}>Okuma yolculuğun, sayılarla.</Text>
          </View>
        </View>

        {error !== null ? (
          <Pressable onPress={handleRefresh} accessibilityRole="button" style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Text style={styles.retry}>Tekrar dene →</Text>
          </Pressable>
        ) : null}

        {/* Ozet sayilar */}
        <View style={styles.tiles}>
          <SummaryTile icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} value={o ? String(o.totalBooks) : '–'} label="Toplam" color={colors.primary} />
          <SummaryTile
            icon={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }}
            value={o ? String(read) : '–'}
            label="Okunan"
            color={colors.secondary}
          />
          <SummaryTile icon={{ ios: 'heart', android: 'favorite', web: 'favorite' }} value={o ? String(o.favoriteCount) : '–'} label="Favori" color={colors.primary} />
          <SummaryTile
            icon={{ ios: 'star', android: 'star', web: 'star' }}
            value={rating.average !== null ? formatRating(rating.average) : '–'}
            label="Ort. Puan"
            color={colors.secondary}
          />
        </View>

        <MonthSummary
          month={month}
          firstIndex={MIN_INDEX}
          lastIndex={monthIndex(now)}
          data={current?.data ?? null}
          books={current?.books ?? null}
          error={monthError}
          onRetry={() => void loadMonth(month)}
          onMonth={selectMonth}
        />

        {o !== null ? (
          <>
            <StatusBreakdown counts={o.statusCounts} total={o.totalBooks} />

            <TopNames
              icon={{ ios: 'person.2', android: 'groups', web: 'groups' }}
              title="En Çok Okunan Yazarlar"
              items={o.topAuthors}
              empty="Kitap bitirdikçe en çok okuduğun yazarlar burada görünecek."
            />

            <TopNames
              icon={{ ios: 'tag', android: 'sell', web: 'sell' }}
              title="En Çok Okunan Türler"
              items={o.topGenres}
              empty="Okuduğun kitapların türü belli oldukça en sevdiğin türler burada görünecek."
              footnote={o.genreMissingCount > 0 ? `Türü bilinmeyen ${o.genreMissingCount} kitap bu listede sayılmadı.` : undefined}
              action={o.genreMissingCount > 0 ? { label: 'Türleri ekle →', onPress: () => router.push('/genre-fill') } : undefined}
            />

            <TopRatedBooks books={o.topRatedBooks} />

            <RatingDistribution buckets={o.ratingDistribution} average={rating.average} rated={rating.rated} />
          </>
        ) : null}

        {yearly.data !== null ? <YearsCard yearly={yearly.data} /> : null}

        {o === null && error === null ? <Text style={styles.loading}>Yükleniyor…</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  headerText: { flex: 1 },
  title: { ...titleSizes.screenTitle, color: colors.primary },
  subtitle: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },
  tiles: { flexDirection: 'row', gap: 8 },
  loading: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 12 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#F6E7E4' },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },
});
