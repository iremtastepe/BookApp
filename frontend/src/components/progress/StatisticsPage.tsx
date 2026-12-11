// Istatistikler (İlerlemen > İstatistikler). Bolumler:
//  - Kitaplığımın Genel Durumu: /api/Statistics/overview (tum zamanlar) ozet sayilari
//  - Ayın Özeti: /api/Statistics/monthly + o ay bitirilen kitaplar
//  - Okuma Analizlerim: /api/Statistics/overview?year=Y (secilen yil): durum dagilimi, yillik ozet, yazarlar,
//    turler, en sevilen kitaplar, puan dagilimi. Kartlar alt alta, tam genislikte.
//  - Yıllara Göre Okuma: /api/Statistics/yearly

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ReactNode, useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { ApiError } from '../../api/ApiError';
import { fetchMonthBooks, MIN_GOAL_YEAR } from '../../api/goals';
import { fetchMonthlyStats, fetchOverview, fetchYearly, fetchYearOverview, formatRating, ratingSummary } from '../../api/statistics';
import { MonthlyReadBookDto, MonthlyStatisticsDto, ReadingStatus } from '../../api/types';
import { monthIndex, YearMonth } from '../goals/GoalOverview';
import { Card, CardHeader } from '../goals/parts';
import { PeriodPicker } from '../goals/PeriodPicker';
import { MonthSummary } from '../stats/MonthSummary';
import {
  RatingDistribution,
  StatusBreakdown,
  SummaryTile,
  TopNames,
  TopRatedBooks,
  YearsCard,
  YearSummary,
} from '../stats/StatsCards';
import { useLoad } from '../../hooks/useLoad';
import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes } from '../../theme/tokens';

const MIN_INDEX = MIN_GOAL_YEAR * 12;

// Yillik karsilastirma yildan bagimsizdir (years tum yillari icerir); bu yil istenir.
const fetchYears = () => fetchYearly(new Date().getFullYear());

// Genis ekranda (buyuk telefonlar, tablet, web) Ayın Özeti yazar/tur kutusu kapaklarin yaninda durur.
const WIDE_MIN = 400;

// header: ustteki İlerlemen basligi ve sekmeleri (sayfayla birlikte kayar).
export function StatisticsPage({ header }: { header: ReactNode }) {
  const today = new Date();
  const now: YearMonth = { year: today.getFullYear(), month: today.getMonth() + 1 };
  const wide = useWindowDimensions().width >= WIDE_MIN;

  // Okuma Analizlerim: secilen yil (varsayilan bu yil).
  const [year, setYear] = useState(now.year);
  const loadYear = useCallback(() => fetchYearOverview(year), [year]);
  const analysis = useLoad(loadYear);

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
    await Promise.all([overview.reload(), analysis.reload(), yearly.reload(), loadMonth(month)]);
    setRefreshing(false);
  }

  const o = overview.data;
  const read = o?.statusCounts.find((s) => s.status === ReadingStatus.Read)?.count ?? 0;
  const totalRating = o ? ratingSummary(o.ratingDistribution) : { average: null, rated: 0 };
  const a = analysis.data;
  const yearRating = a ? ratingSummary(a.ratingDistribution) : { average: null, rated: 0 };
  const current = monthly !== null && monthly.key === monthIndex(month) ? monthly : null;
  const error = overview.error ?? analysis.error ?? yearly.error;
  // Yil seciminde en eski yil: okunan kitaplarin en eskisi (yoksa bu yil).
  const minYear = Math.min(now.year, ...(yearly.data?.years.map((y) => y.year) ?? []));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
      {header}

      {error !== null ? (
        <Pressable onPress={handleRefresh} accessibilityRole="button" style={styles.errorBox}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.retry}>Tekrar dene →</Text>
        </Pressable>
      ) : null}

      {/* Kitapligin genel durumu (tum zamanlar) */}
      <Card>
        <CardHeader
          icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }}
          title="Kitaplığımın Genel Durumu"
          right={wide ? <Text style={styles.pill}>Güncel kitaplık verilerindir.</Text> : null}
        />
        <View style={styles.tiles}>
          <SummaryTile icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} value={o ? String(o.totalBooks) : '–'} label="Toplam Kitap" />
          <SummaryTile icon={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }} value={o ? String(read) : '–'} label="Okunan" />
          <SummaryTile icon={{ ios: 'heart', android: 'favorite_border', web: 'favorite_border' }} value={o ? String(o.favoriteCount) : '–'} label="Favori" />
          <SummaryTile
            icon={{ ios: 'star', android: 'star_border', web: 'star_border' }}
            value={totalRating.average !== null ? formatRating(totalRating.average) : '–'}
            label="Ortalama Puan"
          />
        </View>
      </Card>

      <MonthSummary
        month={month}
        firstIndex={MIN_INDEX}
        lastIndex={monthIndex(now)}
        data={current?.data ?? null}
        books={current?.books ?? null}
        error={monthError}
        onRetry={() => void loadMonth(month)}
        onMonth={selectMonth}
        wide={wide}
      />

      {/* Okuma Analizlerim: secilen yila gore */}
      <View style={styles.analysis}>
        <View style={styles.analysisHeader}>
          <View style={styles.analysisIcon}>
            <SymbolView name={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} size={26} tintColor={palette.paper} />
          </View>
          <View style={styles.flex}>
            <Text style={styles.analysisTitle} numberOfLines={1} adjustsFontSizeToFit>
              Okuma Analizlerim
            </Text>
            <Text style={styles.analysisSubtitle}>Belirlediğin yıla göre okuma verilerini incele.</Text>
          </View>
          <PeriodPicker filled mode="year" value={{ year, month: 1 }} minYear={minYear} max={now} onChange={(v) => setYear(v.year)} />
        </View>

        {a !== null ? (
          <>
            <>
              <StatusBreakdown counts={a.statusCounts} total={a.totalBooks} />
              <YearSummary year={a.year ?? year} count={a.readCount} />
            </>

            <>
              <TopNames
               
                icon={{ ios: 'person.2', android: 'groups', web: 'groups' }}
                title="En Çok Okunan Yazarlar"
                items={a.topAuthors}
                empty="Bu yıl kitap bitirdikçe en çok okuduğun yazarlar burada görünecek."
              />
              <TopNames
               
                icon={{ ios: 'tag', android: 'sell', web: 'sell' }}
                title="En Çok Okunan Türler"
                items={a.topGenres}
                empty="Okuduğun kitapların türü belli oldukça en sevdiğin türler burada görünecek."
                footnote={a.genreMissingCount > 0 ? `Türü bilinmeyen ${a.genreMissingCount} kitap sayılmadı.` : undefined}
                action={a.genreMissingCount > 0 ? { label: 'Türleri ekle →', onPress: () => router.push('/genre-fill') } : undefined}
              />
            </>

            <>
              <TopRatedBooks books={a.topRatedBooks} />
              <RatingDistribution
                buckets={a.ratingDistribution}
                average={yearRating.average}
                rated={yearRating.rated}
               
              />
            </>
          </>
        ) : analysis.error === null ? (
          <Text style={styles.loading}>Yükleniyor…</Text>
        ) : null}
      </View>

      {yearly.data !== null ? <YearsCard yearly={yearly.data} wide={wide} /> : null}

      {o === null && error === null ? <Text style={styles.loading}>Yükleniyor…</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 32, gap: 14 },
  tiles: { flexDirection: 'row', gap: 8 },
  pill: {
    fontFamily: fonts.italic,
    fontSize: 11,
    color: colors.muted,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: palette.cream,
    overflow: 'hidden',
  },

  analysis: { gap: 12, padding: 12, borderRadius: 24, backgroundColor: palette.blush, borderWidth: 1, borderColor: colors.border },
  analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  analysisIcon: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
  analysisTitle: { ...titleSizes.cardTitle, fontSize: 26, color: colors.primary },
  analysisSubtitle: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted },
  loading: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 12 },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#F6E7E4' },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },
});
