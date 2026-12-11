// "Ayın Özeti" karti: basliktaki oklu ay secici (yalnizca sol/sag ok, acilir secim yok), secilen ayda bitirilen kitaplar (kapaklariyla),
// ayin yazari ve turu.
// Veriler: GET /api/Statistics/monthly (ozet) ve GET /api/ReadingGoals/monthly (o ay bitirilen kitaplar).

import { SymbolView } from 'expo-symbols';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { shortMonthTr } from '../../api/goals';
import { MonthlyReadBookDto, MonthlyStatisticsDto, NameCountDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { BookCover } from '../BookCover';
import { fromIndex, monthIndex, YearMonth } from '../goals/GoalOverview';
import { Card, CardHeader, Icon, Stepper } from '../goals/parts';
import { Laurel } from './Decor';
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
  wide: boolean; // genis ekranda yazar/tur kutusu kapaklarin yaninda, dar ekranda altinda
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

export function MonthSummary({ month, firstIndex, lastIndex, data, books, error, onRetry, onMonth, wide }: Props) {
  const selected = monthIndex(month);
  const leaders = data !== null ? monthLeaders(data) : { author: '—', genre: '—' };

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
        <View style={[styles.body, !wide && styles.bodyNarrow]}>
          <View style={styles.topRow}>
            <View style={styles.countBox}>
              <Text style={styles.heroNumber}>{data.completedCount}</Text>
              <Text style={styles.heroLabel}>kitap{'\n'}bitirdin</Text>
              <View style={styles.laurel} pointerEvents="none">
                <Laurel width={92} />
              </View>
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
                    <BookCover title={book.title} uri={book.coverImageUrl} width={wide ? 62 : 56} height={wide ? 92 : 84} radius={3} fontSize={8} />
                  </Pressable>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.flex} />
            )}
          </View>

          <View style={[styles.facts, wide && styles.factsWide]}>
            <Fact icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} label="Ayın Yazarı" value={leaders.author} />
            <View style={wide ? styles.factDivider : styles.factDividerV} />
            <Fact icon={{ ios: 'tag', android: 'sell', web: 'sell' }} label="Ayın Türü" value={leaders.genre} />
          </View>
        </View>
      )}
    </Card>
  );
}

function Fact({ icon, label, value }: { icon: Icon; label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <SymbolView name={icon} size={20} tintColor={colors.primary} />
      <View style={styles.flex}>
        <Text style={styles.factLabel}>{label}</Text>
        <Text style={styles.factValue} numberOfLines={2}>
          {value}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  muted: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  errorRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
  retry: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },

  body: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bodyNarrow: { flexDirection: 'column', alignItems: 'stretch' },
  topRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  countBox: {
    width: 92,
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
    backgroundColor: palette.blush,
  },
  laurel: { position: 'absolute', bottom: 6, left: 0, right: 0, alignItems: 'center' },
  heroNumber: { fontFamily: fonts.serifBold, fontSize: 48, color: colors.primary, fontVariant: ['lining-nums'], marginTop: -12 },
  heroLabel: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 16, color: colors.text, textAlign: 'center' },
  covers: { gap: 10, paddingVertical: 6, paddingRight: 4, alignItems: 'center' },
  coverShadow: { borderRadius: 3, shadowColor: '#2A1408', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },

  facts: { flexDirection: 'row', backgroundColor: palette.blush, borderRadius: 14, padding: 12, gap: 12 },
  factsWide: { flexDirection: 'column', width: 150, gap: 10 },
  fact: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  factDivider: { height: 1, backgroundColor: palette.linen },
  factDividerV: { width: 1, backgroundColor: palette.linen },
  factLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  factValue: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.text },
});
