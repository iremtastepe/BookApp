// "Ayın Özeti" karti: basliktaki oklu ay secici (yalnizca sol/sag ok, acilir secim yok), secilen ayda bitirilen kitaplar (kapaklariyla),
// ayin yazari/turu ve en yuksek/en dusuk puanli kitap.
// Veriler: GET /api/Statistics/monthly (ozet) ve GET /api/ReadingGoals/monthly (o ay bitirilen kitaplar).

import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { shortMonthTr } from '../../api/goals';
import { formatRating } from '../../api/statistics';
import { MonthlyReadBookDto, MonthlyStatisticsDto, NameCountDto, RatedBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { BookCover } from '../BookCover';
import { fromIndex, monthIndex, YearMonth } from '../goals/GoalOverview';
import { Card, CardHeader, Stepper } from '../goals/parts';
import { Stars } from './Stars';
import { openBook } from './StatsCards';

type Props = {
  month: YearMonth;
  firstIndex: number; // seritteki ilk ay
  lastIndex: number; // seritteki son ay (bu ay)
  data: MonthlyStatisticsDto | null; // null: yukleniyor
  books: MonthlyReadBookDto[] | null;
  error: string | null;
  onRetry: () => void;
  onMonth: (m: YearMonth) => void;
};

const names = (items: NameCountDto[]) => items.map((x) => x.name).join(', ');
const unique = (values: (string | null)[]) => [...new Set(values.map((v) => v?.trim() ?? '').filter((v) => v !== ''))];

// Ayin yazari ve turu: o ay en yuksek puan verilen kitap(lar)in yazari ve turu. Ayni en yuksek puani
// paylasan kitaplar varsa hepsi yazilir. Hic puan verilmemisse en cok okunan yazar/tur gosterilir.
function monthLeaders(data: MonthlyStatisticsDto): { author: string; genre: string } {
  const top = data.highestRatedBooks;
  if (top.length > 0) {
    const authors = unique(top.map((b) => b.author));
    const genres = unique(top.map((b) => b.genre));
    return { author: authors.join(', ') || '—', genre: genres.join(', ') || '—' };
  }
  return {
    author: data.topAuthors.length > 0 ? names(data.topAuthors) : '—',
    genre: data.topGenres.length > 0 ? names(data.topGenres) : '—',
  };
}

export function MonthSummary({ month, firstIndex, lastIndex, data, books, error, onRetry, onMonth }: Props) {
  const selected = monthIndex(month);
  const highest = data?.highestRatedBooks[0] ?? null;
  const lowest = data?.lowestRatedBooks[0] ?? null;
  // Tek puanli bir ayda iki liste ayni kitabi icerir: "en dusuk" gizlenir.
  const showLowest = lowest !== null && highest !== null && lowest.rating !== highest.rating;

  return (
    <Card>
      <CardHeader
        icon={{ ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' }}
        title="Ayın Özeti"
        right={
          <Stepper
            compact
            label={`${shortMonthTr(month.month)} ${month.year}`}
            onPrev={() => onMonth(fromIndex(selected - 1))}
            onNext={() => onMonth(fromIndex(selected + 1))}
            prevDisabled={selected <= firstIndex}
            nextDisabled={selected >= lastIndex}
          />
        }
      />

      {error !== null ? (
        <Pressable onPress={onRetry} accessibilityRole="button" style={styles.errorRow}>
          <Text style={styles.errorText}>{error}</Text>
          <Text style={styles.retry}>Tekrar dene →</Text>
        </Pressable>
      ) : data === null ? (
        <Text style={styles.muted}>Yükleniyor…</Text>
      ) : data.completedCount === 0 ? (
        <Text style={styles.muted}>Bu ay bitirdiğin bir kitap yok.</Text>
      ) : (
        <>
          <View style={styles.hero}>
            <View style={styles.heroCount}>
              <Text style={styles.heroNumber}>{data.completedCount}</Text>
              <Text style={styles.heroLabel}>kitap{'\n'}bitirdin</Text>
            </View>
            {books !== null && books.length > 0 ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.covers} style={styles.flex}>
                {books.map((book) => (
                  <Pressable
                    key={book.userBookId}
                    onPress={() => openBook(book.userBookId)}
                    accessibilityRole="button"
                    accessibilityLabel={`${book.title}, ${book.author}`}
                    style={({ pressed }) => [styles.coverShadow, pressed && styles.pressed]}>
                    <BookCover title={book.title} uri={book.coverImageUrl} width={48} height={72} radius={3} fontSize={8} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}
          </View>

          <View style={styles.facts}>
            <Fact label="Ayın yazarı" value={monthLeaders(data).author} />
            <View style={styles.factDivider} />
            <Fact label="Ayın türü" value={monthLeaders(data).genre} />
          </View>

          {highest !== null ? <RatedRow label="En yüksek puan" book={highest} /> : null}
          {showLowest ? <RatedRow label="En düşük puan" book={lowest} /> : null}
        </>
      )}
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue} numberOfLines={2}>
        {value}
      </Text>
    </View>
  );
}

function RatedRow({ label, book }: { label: string; book: RatedBookDto }) {
  return (
    <Pressable
      onPress={() => openBook(book.userBookId)}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${book.title}, ${book.rating} yıldız`}
      style={({ pressed }) => [styles.rated, pressed && styles.pressed]}>
      <BookCover title={book.title} uri={book.coverImageUrl} width={36} height={54} radius={3} fontSize={7} />
      <View style={styles.flex}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.ratedTitle} numberOfLines={1}>
          {book.title}
        </Text>
        <View style={styles.ratedStars}>
          <Stars rating={book.rating} size={12} />
          <Text style={styles.ratedValue}>{formatRating(book.rating)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },

  hero: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroCount: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heroNumber: { fontFamily: fonts.serifBold, fontSize: 54, lineHeight: 58, color: colors.primary, fontVariant: ['lining-nums'] },
  heroLabel: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 18, color: colors.muted },
  covers: { gap: 8, paddingVertical: 4, paddingRight: 4 },
  coverShadow: { borderRadius: 3, shadowColor: '#2A1408', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },

  facts: { flexDirection: 'row', backgroundColor: palette.blush, borderRadius: 14, padding: 12, gap: 12 },
  fact: { flex: 1, gap: 2 },
  factDivider: { width: 1, backgroundColor: palette.linen },
  factLabel: { fontFamily: fonts.sans, fontSize: 11, letterSpacing: 0.4, textTransform: 'uppercase', color: colors.muted },
  factValue: { fontFamily: fonts.serifBold, fontSize: 17, lineHeight: 20, color: colors.text },

  rated: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ratedTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  ratedStars: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 },
  ratedValue: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
});
