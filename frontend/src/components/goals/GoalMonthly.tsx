// "Aylık Hedef" sekmesi: secilen ayin hedefi (yillik hedefin 12'de biri), o ay bitirilen kitaplar ve ayin ozeti
// (tamamlanan, toplam sayfa, hedef durumu).

import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { monthlyTarget, percentOf } from '../../api/goals';
import { MonthlyReadBookDto, MonthlyReadSummaryDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes, woodTones } from '../../theme/tokens';
import { monthNameTr } from '../../utils/dates';
import { BookCover } from '../BookCover';
import { ProgressRing } from '../ProgressRing';
import { fromIndex, YearMonth } from './GoalOverview';
import { BookStack } from './Illustrations';
import { Card, CardHeader, RING_TRACK } from './parts';
import { PeriodPicker } from './PeriodPicker';

type Props = {
  month: YearMonth;
  now: YearMonth;
  minIndex: number;
  annualTarget: number | null; // secilen ayin yilindaki yillik hedef
  count: number; // secilen ayda bitirilen kitap sayisi (istatistikten)
  books: MonthlyReadSummaryDto | null; // null: yukleniyor
  error: string | null;
  onRetry: () => void;
  onMonth: (m: YearMonth) => void;
  onOpenBook: (userBookId: number) => void;
  onSetGoal: () => void;
};

export function GoalMonthly({ month, now, minIndex, annualTarget, count, books, error, onRetry, onMonth, onOpenBook, onSetGoal }: Props) {
  const target = monthlyTarget(annualTarget);
  const percent = percentOf(count, target);
  const remaining = target !== null ? Math.max(0, target - count) : null;
  // Toplam sayfa yalnizca o ayin BUTUN kitaplarinin sayfa sayisi biliniyorsa yazilir; biri bile bilinmiyorsa "–".
  const monthList = books?.books ?? [];
  const pagesKnown = monthList.length > 0 && monthList.every((b) => typeof b.pageCount === 'number' && b.pageCount > 0);
  const totalPages = pagesKnown ? monthList.reduce((sum, b) => sum + (b.pageCount ?? 0), 0) : null;
  const unknownPages = monthList.filter((b) => !(typeof b.pageCount === 'number' && b.pageCount > 0)).length;
  const monthName = monthNameTr(month.month);

  return (
    <View style={styles.gap}>
      <PeriodPicker mode="month" value={month} minYear={fromIndex(minIndex).year} max={now} onChange={onMonth} />

      <Card>
        <View style={styles.goalCard}>
        <ProgressRing percent={Math.min(100, percent)} size={104} thickness={9} color={colors.secondary} trackColor={RING_TRACK}>
          <Text style={styles.ringNumber}>{count}</Text>
          <Text style={styles.ringCaption}>{target !== null ? `/ ${target} kitap` : 'kitap'}</Text>
        </ProgressRing>
        <View style={styles.goalInfo}>
          <Text style={styles.goalTitle}>Aylık Hedefim</Text>
          {target !== null ? (
            <>
              <Text style={styles.goalPercent}>%{percent}</Text>
              <Text style={styles.goalHint}>{`Yıllık hedefin (${annualTarget}) 12'ye bölünür.`}</Text>
            </>
          ) : (
            <>
              <Text style={styles.goalText}>
                {month.year < now.year ? `${month.year} için bir hedef belirlenmemişti.` : 'Aylık hedef, yıllık hedefinden hesaplanır.'}
              </Text>
              {/* Biten yillar icin hedef belirlenmez. */}
              {month.year >= now.year ? (
                <Pressable onPress={onSetGoal} hitSlop={8} accessibilityRole="button" style={styles.setButton}>
                  <Text style={styles.setText}>Yıllık Hedef Belirle</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
        <BookStack width={78} variant="sparkle" />
        </View>
        {remaining !== null ? (
          <View style={[styles.pill, remaining === 0 && styles.pillDone]}>
            <Text style={[styles.pillText, remaining === 0 && styles.pillTextDone]}>
              {remaining === 0 ? 'Bu ayki hedefini tamamladın' : `Hedefe ${remaining} kitap kaldı`}
            </Text>
          </View>
        ) : null}
      </Card>

      <Card>
        <CardHeader icon={{ ios: 'checkmark.seal', android: 'verified', web: 'verified' }} title={`${monthName} Ayında Bitirdiklerim`} />
        {books === null ? (
          error !== null ? (
            <Pressable onPress={onRetry} accessibilityRole="button">
              <Text style={styles.error}>{error} Tekrar dene →</Text>
            </Pressable>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )
        ) : books.books.length === 0 ? (
          <Text style={styles.empty}>Bu ay bitirdiğin bir kitap yok. Bitiş tarihi girilen kitaplar burada görünür.</Text>
        ) : (
          <View style={styles.list}>
            {books.books.map((b, i) => (
              <BookRow key={b.userBookId} book={b} first={i === 0} onPress={() => onOpenBook(b.userBookId)} />
            ))}
          </View>
        )}
      </Card>

      <View style={styles.summary}>
        <View style={styles.summaryArt}>
          <BookStack width={74} variant="cup" />
        </View>
        <View style={styles.summaryHeader}>
          <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} size={20} tintColor={colors.primary} />
          <Text style={styles.summaryTitle}>{monthName} Özeti</Text>
        </View>
        <View style={styles.summaryRow}>
          <SummaryStat value={String(count)} label="Tamamlanan" />
          <View style={styles.summaryDivider} />
          <SummaryStat value={totalPages !== null ? totalPages.toLocaleString('tr-TR') : '–'} label="Toplam Sayfa" />
          <View style={styles.summaryDivider} />
          <SummaryStat value={target !== null ? `%${percent}` : '–'} label="Hedef Durumu" />
        </View>
        {unknownPages > 0 ? (
          <Text style={styles.summaryNote}>
            {unknownPages} kitabın sayfa sayısı bilinmediği için toplam sayfa yazılmadı. Kitabın sayfasından ekleyebilirsin.
          </Text>
        ) : null}
      </View>
    </View>
  );
}

function SummaryStat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.summaryStat}>
      <Text style={styles.summaryValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.summaryLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

function BookRow({ book, first, onPress }: { book: MonthlyReadBookDto; first: boolean; onPress: () => void }) {
  const day = book.finishedDay !== null && book.finishedMonth !== null ? `${book.finishedDay} ${monthNameTr(book.finishedMonth)}` : null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.author}`}
      style={({ pressed }) => [styles.row, !first && styles.rowBorder, pressed && styles.pressed]}>
      <View style={styles.cover}>
        <BookCover title={book.title} uri={book.coverImageUrl} width={46} height={69} radius={3} fontSize={9} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title} numberOfLines={2}>
          {book.title}
        </Text>
        <Text style={styles.author} numberOfLines={1}>
          {book.author}
        </Text>
        <View style={styles.meta}>
          {day !== null ? <Text style={styles.metaText}>{day}</Text> : null}
          {book.rating !== null ? <Text style={styles.rating}>★ {book.rating.toLocaleString('tr-TR')}</Text> : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 14 },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },

  goalCard: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pill: { alignSelf: 'center', paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, backgroundColor: palette.cream },
  pillDone: { backgroundColor: palette.secondaryTint },
  pillText: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  pillTextDone: { color: colors.secondary },

  summary: { borderRadius: 20, padding: 16, gap: 12, backgroundColor: palette.primaryTint, overflow: 'hidden' },
  summaryArt: { position: 'absolute', right: 10, top: 2, opacity: 0.95 },
  summaryHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryTitle: { ...titleSizes.cardTitle, color: colors.primary },
  summaryRow: { flexDirection: 'row' },
  summaryStat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  summaryValue: { fontFamily: fonts.serifBold, fontSize: 28, color: colors.primary, fontVariant: ['lining-nums'] },
  summaryLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  summaryDivider: { width: 1, marginVertical: 4, backgroundColor: colors.border },
  summaryNote: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted, textAlign: 'center' },
  ringNumber: { fontFamily: fonts.serifBold, fontSize: 36, color: colors.primary, fontVariant: ['lining-nums'] },
  ringCaption: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  goalInfo: { flex: 1, gap: 4 },
  goalTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  goalPercent: { fontFamily: fonts.serifBold, fontSize: 34, color: colors.secondary, fontVariant: ['lining-nums'] },
  goalText: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  goalHint: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted, marginTop: 2 },
  setButton: { alignSelf: 'flex-start', marginTop: 6, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.primary },
  setText: { fontFamily: fonts.bold, fontSize: 14, color: '#FBF4E8' },

  list: {},
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  rowBorder: { borderTopWidth: 1, borderTopColor: colors.border },
  cover: { borderRadius: 3, shadowColor: '#2A1408', shadowOpacity: 0.2, shadowRadius: 4, shadowOffset: { width: 1, height: 3 }, elevation: 3 },
  title: { fontFamily: fonts.serifBold, fontSize: 18, color: colors.text },
  author: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  meta: { flexDirection: 'row', gap: 10, marginTop: 3 },
  metaText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  rating: { fontFamily: fonts.bold, fontSize: 12, color: woodTones.brassDark },
  empty: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  error: { fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
});
