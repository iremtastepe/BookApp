// Istatistikler ekraninin kartlari. Hepsi /api/Statistics/overview ve /yearly yanitlarini gosterir;
// kart cercevesi ve basligi Hedeflerim ile ortaktir (goals/parts).

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { FilterKey } from '../../api/library';
import { formatRating } from '../../api/statistics';
import { NameCountDto, RatedBookDto, RatingBucketDto, ReadingStatus, StatusCountDto, YearlyStatisticsDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { BookCover } from '../BookCover';
import { BookStack } from '../goals/Illustrations';
import { Card, CardHeader, Icon } from '../goals/parts';
import { OpenBook } from './Decor';
import { Stars } from './Stars';

export const openBook = (userBookId: number) =>
  router.push({ pathname: '/library-book', params: { id: String(userBookId) } });

// ---- Ust sayi kartlari ----

export function SummaryTile({ icon, value, label }: { icon: Icon; value: string; label: string }) {
  return (
    <View style={styles.tile} accessible accessibilityLabel={`${label}: ${value}`}>
      <SymbolView name={icon} size={24} tintColor={colors.primary} />
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.tileLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

// ---- Yillik okuma ozeti: secilen yilda bitirilen kitap sayisi ----

export function YearSummary({ year, count, style }: { year: number; count: number; style?: object }) {
  return (
    <Card style={style}>
      <CardHeader icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} title="Yıllık Okuma Özeti" />
      <View style={styles.yearSummary}>
        <View style={styles.flex}>
          <Text style={styles.yearSummaryValue} accessibilityLabel={`${year} yılında ${count} kitap tamamladın`}>
            {count} <Text style={styles.yearSummaryUnit}>kitap</Text>
          </Text>
          <Text style={styles.yearSummaryNote}>
            {year} yılında{'\n'}tamamladığın kitap sayısı.
          </Text>
        </View>
        <OpenBook width={96} />
      </View>
    </Card>
  );
}

// ---- Kitapligin durumu: tek seritte raflarin payi + aciklama ----
// Liste Kitaplığım raflariyla ayni: "Okumadım" = henuz baslanmamis + siradaki kitaplar (Ana Sayfa'daki sayi da boyle);
// "Sırada" ayrica kendi satirinda da gosterilir (Okumadım'in bir parcasi). Cubukta her durum bir kez yer alir:
// Okumadım dilimi yalnizca baslanmamis kitaplar, Sırada dilimi siradakiler; ikisi yan yana Okumadım'in tamamidir.
// Satira dokununca kitaplik o rafla acilir.

// Cubuk renkleri: durumlarin payi ayirt edilsin diye her raf ayri renktedir. Uygulamada durum etiketleri ana mor
// oldugu icin burada mor kullanilmaz; parsomen zeminle uyumlu, sicak ve soluk tonlar secildi.
const STATUS_CHART = {
  read: woodTones.brass, // piring / altin
  reading: '#C48C93', // gul kurusu
  unread: '#7F95A9', // soluk lacivert
  nextUp: '#A9BCCB', // acik mavi-gri (Okumadım'in acik tonu: ayni ailedendir)
  dnf: '#AE9F90', // sicak gri
} as const;

type StatusGroup = {
  key: FilterKey;
  label: string;
  statuses: ReadingStatus[]; // listedeki sayi
  bar: ReadingStatus[]; // cubuktaki dilim (cakisma olmasin diye)
  color: string;
};

const statusGroups: StatusGroup[] = [
  { key: 'read', label: 'Okudum', statuses: [ReadingStatus.Read], bar: [ReadingStatus.Read], color: STATUS_CHART.read },
  { key: 'reading', label: 'Okuyorum', statuses: [ReadingStatus.Reading], bar: [ReadingStatus.Reading], color: STATUS_CHART.reading },
  {
    key: 'unread',
    label: 'Okumadım',
    statuses: [ReadingStatus.NotStarted, ReadingStatus.NextUp],
    bar: [ReadingStatus.NotStarted],
    color: STATUS_CHART.unread,
  },
  { key: 'nextUp', label: 'Sırada', statuses: [ReadingStatus.NextUp], bar: [ReadingStatus.NextUp], color: STATUS_CHART.nextUp },
  { key: 'dnf', label: 'Yarım bıraktım', statuses: [ReadingStatus.DidNotFinish], bar: [ReadingStatus.DidNotFinish], color: STATUS_CHART.dnf },
];

const openShelf = (status: FilterKey) =>
  router.navigate({ pathname: '/library', params: { status, at: String(Date.now()) } });

export function StatusBreakdown({ counts, total, style }: { counts: StatusCountDto[]; total: number; style?: object }) {
  const countOf = (status: ReadingStatus) => counts.find((c) => c.status === status)?.count ?? 0;
  const sum = (statuses: ReadingStatus[]) => statuses.reduce<number>((n, s) => n + countOf(s), 0);
  const rows = statusGroups.map((g) => ({ ...g, count: sum(g.statuses), barCount: sum(g.bar) }));

  return (
    <Card style={style}>
      <CardHeader icon={{ ios: 'books.vertical', android: 'auto_stories', web: 'auto_stories' }} title="Kitaplığımın Durumu" />
      {total === 0 ? (
        <Text style={styles.empty}>Kitaplığın boş. Kitap ekledikçe dağılımı burada göreceksin.</Text>
      ) : (
        <>
          <View style={styles.stack}>
            {rows
              .filter((r) => r.barCount > 0)
              .map((r) => (
                <View key={r.key} style={{ flex: r.barCount, backgroundColor: r.color }} />
              ))}
          </View>
          <View style={styles.legend}>
            {rows.map((r) => (
              <Pressable
                key={r.key}
                onPress={() => openShelf(r.key)}
                accessibilityRole="button"
                accessibilityLabel={`${r.label}: ${r.count} kitap, kitaplıkta göster`}
                style={({ pressed }) => [styles.legendRow, pressed && styles.pressed]}>
                <View style={[styles.legendDot, { backgroundColor: r.color }]} />
                <Text style={styles.legendLabel}>{r.label}</Text>
                <Text style={styles.legendCount}>{r.count}</Text>
                <Text style={styles.legendPercent}>%{Math.round((r.count / total) * 100)}</Text>
              </Pressable>
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

// ---- Sirali ad listesi (yazarlar, turler) ----

export function TopNames({
  icon,
  title,
  items,
  empty,
  footnote,
  action,
  style,
}: {
  style?: object;
  icon: Icon;
  title: string;
  items: NameCountDto[];
  empty: string;
  footnote?: string;
  action?: { label: string; onPress: () => void };
}) {
  const max = items.length > 0 ? items[0].count : 0;
  return (
    <Card style={style}>
      <CardHeader icon={icon} title={title} />
      {items.length === 0 ? (
        <Text style={styles.empty}>{empty}</Text>
      ) : (
        <View style={styles.list}>
          {items.map((item, i) => (
            <View key={item.name} style={styles.rankRow} accessible accessibilityLabel={`${i + 1}. ${item.name}, ${item.count} kitap`}>
              <View style={[styles.rankBadge, i === 0 && styles.rankBadgeFirst]}>
                <Text style={[styles.rankText, i === 0 && styles.rankTextFirst]}>{i + 1}</Text>
              </View>
              <View style={styles.flex}>
                <View style={styles.rankLine}>
                  <Text style={styles.rankName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.rankCount}>{item.count} kitap</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.trackFill, { width: `${(item.count / max) * 100}%` }]} />
                </View>
              </View>
            </View>
          ))}
        </View>
      )}
      {footnote || action ? (
        <View style={styles.footRow}>
          {footnote ? <Text style={[styles.footnote, styles.flex]}>{footnote}</Text> : <View style={styles.flex} />}
          {action ? (
            <Pressable onPress={action.onPress} accessibilityRole="button" hitSlop={10} style={({ pressed }) => [styles.actionButton, pressed && styles.pressed]}>
              <Text style={styles.actionText}>{action.label}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

// ---- En yuksek puanli kitaplar: kapak, ad, yazar, yildiz ----

export function TopRatedBooks({ books, style }: { books: RatedBookDto[]; style?: object }) {
  return (
    <Card style={style}>
      <CardHeader icon={{ ios: 'star', android: 'star', web: 'star' }} title="En Sevdiğim Kitaplar" />
      {books.length === 0 ? (
        <Text style={styles.empty}>Okuduğun kitaplara puan verdikçe en sevdiklerin burada sıralanacak.</Text>
      ) : (
        <View style={styles.list}>
          {books.map((book, i) => (
            <Pressable
              key={book.userBookId}
              onPress={() => openBook(book.userBookId)}
              accessibilityRole="button"
              accessibilityLabel={`${i + 1}. ${book.title}, ${book.author}, ${book.rating} yıldız`}
              style={({ pressed }) => [styles.bookRow, pressed && styles.pressed]}>
              <Text style={styles.bookRank}>{i + 1}</Text>
              <View style={styles.coverShadow}>
                <BookCover title={book.title} uri={book.coverImageUrl} width={40} height={60} radius={3} fontSize={7} />
              </View>
              <View style={styles.flex}>
                <Text style={styles.bookTitle} numberOfLines={2}>
                  {book.title}
                </Text>
                <Text style={styles.bookAuthor} numberOfLines={1}>
                  {book.author}
                </Text>
                <View style={styles.bookRating}>
                  <Stars rating={book.rating} />
                  <Text style={styles.bookRatingText}>{formatRating(book.rating)}</Text>
                </View>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </Card>
  );
}

// ---- Puan dagilimi: 1,0 - 5,0 arasi dokuz dikey cubuk ----

const CHART_HEIGHT = 96;

export function RatingDistribution({
  buckets,
  average,
  rated,
  style,
}: {
  buckets: RatingBucketDto[];
  average: number | null;
  rated: number;
  style?: object;
}) {
  const max = Math.max(1, ...buckets.map((b) => b.count));
  return (
    <Card style={style}>
      <CardHeader icon={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} title="Puan Dağılımı" />
      {average === null ? (
        <Text style={styles.empty}>Henüz puan verdiğin bir kitap yok.</Text>
      ) : (
        <>
          <View style={styles.averageRow}>
            <Text style={styles.averageValue}>{formatRating(average)}</Text>
            <View style={styles.averageInfo}>
              <Stars rating={Math.round(average * 2) / 2} size={16} />
              <Text style={styles.averageLabel}>Ortalama puanın</Text>
              <Text style={styles.averageNote}>{rated} puanlı kitap</Text>
            </View>
          </View>
          <View style={styles.chart}>
            {buckets.map((b) => (
              <View key={b.rating} style={styles.chartCol} accessible accessibilityLabel={`${formatRating(b.rating)} puan: ${b.count} kitap`}>
                <Text style={styles.chartCount}>{b.count > 0 ? b.count : ''}</Text>
                <View style={styles.chartTrack}>
                  <View
                    style={[
                      styles.chartBar,
                      { height: b.count > 0 ? Math.max(6, (b.count / max) * CHART_HEIGHT) : 3 },
                      b.count === 0 && styles.chartBarEmpty,
                    ]}
                  />
                </View>
                <Text style={[styles.chartLabel, Number.isInteger(b.rating) && styles.chartLabelWhole]}>{formatRating(b.rating)}</Text>
              </View>
            ))}
          </View>
        </>
      )}
    </Card>
  );
}

// ---- Yillara gore okunan kitaplar: yatay cubuklar, en yeni yil ustte ----

export function YearsCard({ yearly, wide }: { yearly: YearlyStatisticsDto; wide: boolean }) {
  // En eski okuma yilindan bu yila kadar her yil gosterilir; o yil kitap yoksa 0 yazilir.
  const counted = yearly.years;
  const thisYear = new Date().getFullYear();
  const first = counted.length > 0 ? Math.min(...counted.map((y) => y.year)) : thisYear;
  const last = Math.max(thisYear, ...counted.map((y) => y.year));
  const years =
    counted.length === 0
      ? []
      : Array.from({ length: last - first + 1 }, (_, i) => last - i).map((year) => ({
          year,
          count: counted.find((y) => y.year === year)?.count ?? 0,
        }));
  const max = Math.max(1, ...years.map((y) => y.count));

  return (
    <Card>
      <CardHeader icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} title="Yıllara Göre Okuma" />
      {years.length === 0 ? (
        <Text style={styles.empty}>Bitirme tarihi girilmiş kitabın olunca yıllara göre okuman burada görünecek.</Text>
      ) : (
        <View style={styles.yearsBody}>
        <View style={[styles.list, styles.flex]}>
          {years.map((y) => (
            <View key={y.year} style={styles.yearRow} accessible accessibilityLabel={`${y.year}: ${y.count} kitap`}>
              <Text style={styles.yearLabel}>{y.year}</Text>
              <View style={[styles.track, styles.yearTrack]}>
                <View style={[styles.trackFill, styles.yearFill, { width: `${(y.count / max) * 100}%` }, y.count === max && styles.yearFillBest]} />
              </View>
              <Text style={styles.yearCount}>{y.count}</Text>
            </View>
          ))}
        </View>
        {wide ? <BookStack width={104} variant="cup" /> : null}
        </View>
      )}
      {yearly.undatedReadCount > 0 ? (
        <Text style={styles.footnote}>Bitirme tarihi girilmemiş {yearly.undatedReadCount} kitap bu listede yok.</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  empty: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.muted },
  footnote: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted },
  footRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  actionButton: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: palette.primaryTint },
  actionText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  list: { gap: 12 },

  tile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 16,
    backgroundColor: palette.paper,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  tileValue: { fontFamily: fonts.serifBold, fontSize: 32, color: colors.primary, fontVariant: ['lining-nums'] },
  tileLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.text },

  yearSummary: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  yearSummaryValue: { fontFamily: fonts.serifBold, fontSize: 52, color: colors.primary, fontVariant: ['lining-nums'] },
  yearSummaryUnit: { fontSize: 36 },
  yearSummaryNote: { fontFamily: fonts.italic, fontSize: 12, lineHeight: 17, color: colors.muted },
  yearsBody: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  stack: { flexDirection: 'row', height: 14, borderRadius: 7, overflow: 'hidden', gap: 2 },
  legend: { gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  legendCount: { minWidth: 24, textAlign: 'right', fontFamily: fonts.bold, fontSize: 13, color: colors.text, fontVariant: ['tabular-nums'] },
  legendPercent: { width: 38, textAlign: 'right', fontFamily: fonts.sans, fontSize: 13, color: colors.muted, fontVariant: ['tabular-nums'] },

  rankRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rankBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.cream },
  rankBadgeFirst: { backgroundColor: colors.primary },
  rankText: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.primary, fontVariant: ['lining-nums'] },
  rankTextFirst: { color: palette.paper },
  rankLine: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginBottom: 6 },
  rankName: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  rankCount: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  track: { height: 6, borderRadius: 3, backgroundColor: palette.track, overflow: 'hidden' },
  trackFill: { height: '100%', borderRadius: 3, backgroundColor: colors.primary },

  bookRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bookRank: { width: 16, textAlign: 'center', fontFamily: fonts.serifBold, fontSize: 20, color: colors.muted, fontVariant: ['lining-nums'] },
  coverShadow: { borderRadius: 3, shadowColor: '#2A1408', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },
  bookTitle: { fontFamily: fonts.serifBold, fontSize: 17, lineHeight: 20, color: colors.text },
  bookAuthor: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 1 },
  bookRating: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  bookRatingText: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },

  averageRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  averageValue: { fontFamily: fonts.serifBold, fontSize: 46, lineHeight: 50, color: colors.primary, fontVariant: ['lining-nums'] },
  averageInfo: { gap: 4 },
  averageLabel: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  averageNote: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  chartCol: { flex: 1, alignItems: 'center', gap: 4 },
  chartCount: { fontFamily: fonts.bold, fontSize: 11, color: colors.text, minHeight: 14 },
  chartTrack: { height: CHART_HEIGHT, justifyContent: 'flex-end', alignSelf: 'stretch' },
  chartBar: { borderTopLeftRadius: 5, borderTopRightRadius: 5, backgroundColor: colors.primary },
  chartBarEmpty: { backgroundColor: palette.linen, borderRadius: 2 },
  chartLabel: { fontFamily: fonts.sans, fontSize: 10, color: colors.muted },
  chartLabelWhole: { fontFamily: fonts.bold, color: colors.text },

  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  yearLabel: { width: 42, fontFamily: fonts.bold, fontSize: 14, color: colors.text, fontVariant: ['tabular-nums'] },
  yearTrack: { flex: 1, height: 12, borderRadius: 6 },
  yearFill: { borderRadius: 6, backgroundColor: palette.rose },
  yearFillBest: { backgroundColor: colors.primary },
  yearCount: { minWidth: 26, textAlign: 'right', fontFamily: fonts.serifBold, fontSize: 18, color: colors.primary, fontVariant: ['lining-nums'] },
});
