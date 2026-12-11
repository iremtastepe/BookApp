// İlerlemen > Genel Bakış: secilen yilin okuma ozeti (bitirilen, ortalama puan, favori, tur sayisi), yillik hedef,
// okuma serisi (SIMDILIK ORNEK: gercek seri takibi yok), aylara gore okuma, son okunanlar ve tur dagilimi.
// Yila bagli bolumler (ozet, hedef, aylar, turler) yil secicisine gore yenilenir. Yeni API ucu yoktur:
// /api/Statistics/overview?year, /api/ReadingGoals/{year}, /api/Statistics/yearly?year ve /api/Library kullanilir.

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ReactNode, useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { fetchGoal, fetchYearly, percentOf, shortMonthTr } from '../../api/goals';
import { fetchRecentlyFinished } from '../../api/home';
import { fetchYearOverview, formatRating, ratingSummary } from '../../api/statistics';
import { NameCountDto, UserBookDto, YearlyStatisticsDto } from '../../api/types';
import { useLoad } from '../../hooks/useLoad';
import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes } from '../../theme/tokens';
import { BookCover } from '../BookCover';
import { BookStack } from '../goals/Illustrations';
import { Card, Icon } from '../goals/parts';
import { PeriodPicker } from '../goals/PeriodPicker';
import { ProgressBar } from '../ProgressBar';
import { Stars } from '../stats/Stars';

// Okuma serisi icin ORNEK veri. Gercek okuma gunu takibi gelene kadar yalnizca tasarimi gosterir; hicbir yere
// kaydedilmez ve hesaplanmaz.
const MOCK_STREAK_DAYS = 5;

// Bu genislikten itibaren "Son Okuduklarım" ve "Tür Dağılımım" yan yana durur.
const WIDE_MIN = 520;

// Ilk yillik istatistik istegi: yil listesi (yil secicinin en eski yili) her yanitta gelir.
const fetchThisYear = () => fetchYearly(new Date().getFullYear());

type Props = { header: ReactNode; onOpenGoals: () => void; onOpenStats: () => void };

export function OverviewPage({ header, onOpenGoals, onOpenStats }: Props) {
  const today = new Date();
  const now = { year: today.getFullYear(), month: today.getMonth() + 1 };
  const wide = useWindowDimensions().width >= WIDE_MIN;

  const [year, setYear] = useState(now.year);
  const loadSummary = useCallback(() => fetchYearOverview(year), [year]);
  const loadGoal = useCallback(() => fetchGoal(year), [year]);
  const loadMonths = useCallback(() => fetchYearly(year), [year]);

  const summary = useLoad(loadSummary);
  const goal = useLoad(loadGoal);
  const months = useLoad(loadMonths);
  const years = useLoad(fetchThisYear);
  const recent = useLoad(fetchRecentlyFinished);

  const [refreshing, setRefreshing] = useState(false);
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([summary.reload(), goal.reload(), months.reload(), years.reload(), recent.reload()]);
    setRefreshing(false);
  }

  const s = summary.data;
  const rating = s ? ratingSummary(s.ratingDistribution) : { average: null, rated: 0 };
  const minYear = Math.min(now.year, ...(years.data?.years.map((y) => y.year) ?? []));
  const error = summary.error ?? goal.error ?? months.error ?? recent.error;
  // Yanit henuz secilen yila ait degilse (yil yeni degisti) eski yilin verisi gosterilmez.
  const monthData = months.data !== null && months.data.year === year ? months.data : null;
  const goalData = goal.data !== null && goal.data.year === year ? goal.data : null;
  const summaryData = s !== null && (s.year ?? year) === year ? s : null;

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

      {/* Yillik ozet */}
      <Card>
        <View style={styles.cardHeader}>
          <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={22} tintColor={colors.primary} />
          <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>
            {year} Okuma Özeti
          </Text>
          <PeriodPicker mode="year" compact value={{ year, month: 1 }} minYear={minYear} max={now} onChange={(v) => setYear(v.year)} />
        </View>
        <View style={styles.summaryRow}>
          <SummaryItem icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} value={summaryData ? String(summaryData.readCount) : '–'} label={'Bitirdiğim\nKitap'} />
          <Divider />
          <SummaryItem
            icon={{ ios: 'star', android: 'star_border', web: 'star_border' }}
            value={summaryData && rating.average !== null ? formatRating(rating.average) : '–'}
            label={'Ortalama\nPuan'}
          />
          <Divider />
          <SummaryItem icon={{ ios: 'heart', android: 'favorite_border', web: 'favorite_border' }} value={summaryData ? String(summaryData.favoriteCount) : '–'} label={'Favori\nKitap'} />
          <Divider />
          {/* Backend en cok okunan 5 turu dondurur; 5 tur geldiyse daha fazlasi olabilir. */}
          <SummaryItem
            icon={{ ios: 'square.stack', android: 'layers', web: 'layers' }}
            value={summaryData ? `${summaryData.topGenres.length}${summaryData.topGenres.length >= 5 ? '+' : ''}` : '–'}
            label={'Farklı\nTür'}
          />
        </View>
      </Card>

      {/* Yillik hedef ve okuma serisi */}
      <View style={styles.pair}>
        <Card style={styles.half}>
          <HalfHeader icon={{ ios: 'target', android: 'track_changes', web: 'track_changes' }} title="Yıllık Hedefim" onPress={onOpenGoals} />
          {goalData !== null && goalData.targetBooks !== null ? (
            <>
              <Text style={styles.goalLine}>
                <Text style={styles.goalNumber}>{goalData.readBooksCount}</Text> / {goalData.targetBooks} kitap
              </Text>
              <ProgressBar percent={Math.min(100, percentOf(goalData.readBooksCount, goalData.targetBooks))} color={colors.primary} />
              <Text style={styles.small}>%{percentOf(goalData.readBooksCount, goalData.targetBooks)} tamamladın.</Text>
            </>
          ) : goalData !== null ? (
            <>
              <Text style={styles.small}>{year} için hedef belirlenmedi.</Text>
              <Pressable onPress={onOpenGoals} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>Hedef belirle →</Text>
              </Pressable>
            </>
          ) : (
            <Text style={styles.small}>Yükleniyor…</Text>
          )}
        </Card>

        <Card style={styles.half}>
          <HalfHeader
            icon={{ ios: 'flame', android: 'local_fire_department', web: 'local_fire_department' }}
            title="Okuma Serim"
            onPress={() => Alert.alert('Okuma Serim', 'Okuma serisi takibi yakında geliyor. Şimdilik örnek bir görünüm.')}
          />
          <View style={styles.streakDecor} pointerEvents="none">
            <BookStack width={78} variant="cup" />
          </View>
          <Text style={styles.streakNumber}>{MOCK_STREAK_DAYS} gün</Text>
          <Text style={styles.streakText}>Harika gidiyorsun!</Text>
          <View style={styles.soon}>
            <Text style={styles.soonText}>Yakında · örnek</Text>
          </View>
        </Card>
      </View>

      {/* Aylara gore okuma */}
      <Card>
        <View style={styles.cardHeader}>
          <SymbolView name={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} size={22} tintColor={colors.primary} />
          <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>
            Aylara Göre Okuma
          </Text>
          <PeriodPicker mode="year" compact value={{ year, month: 1 }} minYear={minYear} max={now} onChange={(v) => setYear(v.year)} />
        </View>
        {monthData !== null ? <MonthBars data={monthData} /> : <Text style={styles.small}>Yükleniyor…</Text>}
      </Card>

      {/* Son okunanlar ve tur dagilimi */}
      <View style={wide ? styles.pair : styles.stack}>
        <Card style={wide ? styles.half : undefined}>
          <HalfHeader icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} title="Son Okuduklarım" onPress={openReadShelf} />
          <RecentBooks books={recent.data} />
        </Card>

        <Card style={wide ? styles.half : undefined}>
          <HalfHeader icon={{ ios: 'tag', android: 'sell', web: 'sell' }} title="Tür Dağılımım" onPress={onOpenStats} />
          {summaryData !== null ? (
            <GenreDonut genres={summaryData.topGenres} known={summaryData.readCount - summaryData.genreMissingCount} />
          ) : (
            <Text style={styles.small}>Yükleniyor…</Text>
          )}
        </Card>
      </View>
    </ScrollView>
  );
}

const openReadShelf = () => router.navigate({ pathname: '/library', params: { status: 'read', at: String(Date.now()) } });
const openBook = (book: UserBookDto) => router.push({ pathname: '/library-book', params: { id: String(book.id) } });

function SummaryItem({ icon, value, label }: { icon: Icon; value: string; label: string }) {
  return (
    <View style={styles.summaryItem}>
      <SymbolView name={icon} size={24} tintColor={colors.primary} />
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.summaryLabel}>{label}</Text>
    </View>
  );
}

const Divider = () => <View style={styles.divider} />;

function HalfHeader({ icon, title, onPress }: { icon: Icon; title: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.cardHeader} hitSlop={4}>
      <SymbolView name={icon} size={18} tintColor={colors.primary} />
      <Text style={styles.halfTitle} numberOfLines={2}>
        {title}
      </Text>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={13} tintColor={colors.muted} />
    </Pressable>
  );
}

// 12 aylik cubuk grafik; her cubugun ustunde o ay bitirilen kitap sayisi.
function MonthBars({ data }: { data: YearlyStatisticsDto }) {
  const counts = Array.from({ length: 12 }, (_, i) => data.months.find((m) => m.month === i + 1)?.count ?? 0);
  const peak = Math.max(2, ...counts);
  const HEIGHT = 92;

  return (
    <View>
      <View style={[styles.bars, { height: HEIGHT + 20 }]}>
        {counts.map((count, i) => (
          <View key={i} style={styles.barSlot} accessibilityLabel={`${shortMonthTr(i + 1)}: ${count} kitap`}>
            <Text style={styles.barValue}>{count}</Text>
            <View style={[styles.bar, { height: count > 0 ? Math.max(6, (count / peak) * HEIGHT) : 2 }, count === 0 && styles.barEmpty]} />
          </View>
        ))}
      </View>
      <View style={styles.barLabels}>
        {counts.map((_, i) => (
          <Text key={i} style={styles.barLabel} numberOfLines={1} adjustsFontSizeToFit>
            {shortMonthTr(i + 1)}
          </Text>
        ))}
      </View>
      {data.unknownMonthCount > 0 ? <Text style={styles.footnote}>Ayı bilinmeyen {data.unknownMonthCount} kitap grafikte yok.</Text> : null}
    </View>
  );
}

function RecentBooks({ books }: { books: UserBookDto[] | null }) {
  if (books === null) return <Text style={styles.small}>Yükleniyor…</Text>;
  if (books.length === 0) return <Text style={styles.small}>Bitirdiğin kitaplar burada görünecek.</Text>;

  const shown = books.slice(0, 3);
  return (
    <View style={styles.recentRow}>
      {shown.map((book) => (
        <Pressable
          key={book.id}
          onPress={() => openBook(book)}
          accessibilityRole="button"
          accessibilityLabel={`${book.title}, ${book.author}`}
          style={({ pressed }) => [styles.recent, pressed && styles.pressed]}>
          <View style={styles.coverShadow}>
            <BookCover title={book.title} uri={book.coverImageUrl} width={70} height={105} radius={4} fontSize={10} />
          </View>
          <Stars rating={book.rating} size={12} />
        </Pressable>
      ))}
      {Array.from({ length: 3 - shown.length }, (_, i) => (
        <View key={`gap-${i}`} style={styles.recent} />
      ))}
    </View>
  );
}

const DONUT_COLORS = [palette.bordeaux, '#D69A9E', '#A9B8CC', '#D8C3A0'];

// En cok okunan uc tur ve "Diğer". Yuzdeler turu bilinen bitirilmis kitaplara gore hesaplanir.
function GenreDonut({ genres, known }: { genres: NameCountDto[]; known: number }) {
  const top = genres.slice(0, 3);
  const topSum = top.reduce((sum, g) => sum + g.count, 0);
  const total = Math.max(known, genres.reduce((sum, g) => sum + g.count, 0));
  if (total === 0 || top.length === 0) {
    return <Text style={styles.small}>Bu yıl türü belli kitap bitirdikçe dağılım burada görünecek.</Text>;
  }

  const slices = [...top.map((g) => ({ name: g.name, count: g.count })), { name: 'Diğer', count: total - topSum }].filter((x) => x.count > 0);
  const SIZE = 116;
  const STROKE = 22;
  const r = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;

  return (
    <View style={styles.donutRow}>
      <View style={{ width: SIZE, height: SIZE }}>
        {/* Dilimler saat 12 yonunden baslasin diye cizim -90 derece dondurulur. */}
        <Svg width={SIZE} height={SIZE} style={styles.donutSvg}>
          {slices.map((slice, i) => {
            const length = (slice.count / total) * circumference;
            const circle = (
              <Circle
                key={slice.name}
                cx={SIZE / 2}
                cy={SIZE / 2}
                r={r}
                stroke={DONUT_COLORS[i % DONUT_COLORS.length]}
                strokeWidth={STROKE}
                fill="none"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
              />
            );
            offset += length;
            return circle;
          })}
        </Svg>
        <View style={styles.donutCenter} pointerEvents="none">
          <SymbolView name={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} size={26} tintColor={colors.primary} />
        </View>
      </View>

      <View style={styles.legend}>
        {slices.map((slice, i) => (
          <View key={slice.name} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: DONUT_COLORS[i % DONUT_COLORS.length] }]} />
            <Text style={styles.legendName} numberOfLines={1}>
              {slice.name}
            </Text>
            <Text style={styles.legendPercent}>%{Math.round((slice.count / total) * 100)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, gap: 14 },
  pressed: { opacity: 0.8 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, ...titleSizes.cardTitle, color: colors.primary },
  halfTitle: { flex: 1, fontFamily: fonts.serifBold, fontSize: 18, color: colors.primary },
  small: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  footnote: { fontFamily: fonts.italic, fontSize: 11, color: colors.muted, marginTop: 8 },

  summaryRow: { flexDirection: 'row', alignItems: 'stretch' },
  summaryItem: { flex: 1, alignItems: 'center', gap: 2 },
  summaryValue: { fontFamily: fonts.serifBold, fontSize: 34, color: colors.primary, fontVariant: ['lining-nums'] },
  summaryLabel: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 16, color: colors.muted, textAlign: 'center' },
  divider: { width: 1, marginVertical: 6, backgroundColor: colors.border },

  pair: { flexDirection: 'row', gap: 12, alignItems: 'stretch' },
  stack: { gap: 14 },
  half: { flex: 1, minWidth: 0, gap: 10, paddingHorizontal: 14 },

  goalLine: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  goalNumber: { fontFamily: fonts.serifBold, fontSize: 38, color: colors.primary, fontVariant: ['lining-nums'] },

  streakDecor: { position: 'absolute', right: 6, bottom: 8, opacity: 0.55 },
  streakNumber: { fontFamily: fonts.serifBold, fontSize: 36, color: colors.primary },
  streakText: { fontFamily: fonts.sans, fontSize: 13, color: colors.text, marginTop: -6 },
  soon: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: palette.cream },
  soonText: { fontFamily: fonts.italic, fontSize: 10, color: colors.muted },

  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4 },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  barValue: { fontFamily: fonts.sans, fontSize: 12, color: colors.text },
  bar: { width: '80%', maxWidth: 40, borderTopLeftRadius: 3, borderTopRightRadius: 3, backgroundColor: palette.bordeaux },
  barEmpty: { backgroundColor: colors.border },
  barLabels: { flexDirection: 'row', gap: 4, marginTop: 6, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 6 },
  barLabel: { flex: 1, textAlign: 'center', fontFamily: fonts.sans, fontSize: 11, color: colors.muted },

  recentRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  recent: { flex: 1, alignItems: 'center', gap: 6 },
  coverShadow: {
    borderRadius: 4,
    shadowColor: '#2A1408',
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 1, height: 4 },
    elevation: 4,
  },

  donutSvg: { transform: [{ rotate: '-90deg' }] },
  donutRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  donutCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  legend: { flex: 1, gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendName: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  legendPercent: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },

  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, backgroundColor: '#F6E7E4' },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },
});
