// "Genel Bakış" sekmesi: yillik hedef karti, uc sayi karti ve aylik okuma grafigi + aylik hedef.

import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { monthlyTarget, shortMonthTr } from '../../api/goals';
import { AnnualReadingGoalDto, OverviewStatisticsDto, ReadingStatus, YearlyStatisticsDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { ProgressBar } from '../ProgressBar';
import { ProgressRing } from '../ProgressRing';
import { GoalEditor } from './GoalEditor';
import { Bar, Card, CardHeader, Icon, MonthChart, MonthGoalBox, RING_TRACK, Stepper } from './parts';
import { PeriodPicker } from './PeriodPicker';

export type YearMonth = { year: number; month: number };
export const monthIndex = (m: YearMonth) => m.year * 12 + (m.month - 1);
export const fromIndex = (i: number): YearMonth => ({ year: Math.floor(i / 12), month: (i % 12) + 1 });

const WINDOW = 6;

type Props = {
  goals: Record<number, AnnualReadingGoalDto>; // yila gore hedefler (yuklenenler)
  overview: OverviewStatisticsDto | null;
  yearly: Record<number, YearlyStatisticsDto>;
  month: YearMonth;
  now: YearMonth;
  minIndex: number;
  onMonth: (m: YearMonth) => void;
  onOpenYearly: () => void;
  onSaved: (goal: AnnualReadingGoalDto) => void;
};

export function GoalOverview({ goals, overview, yearly, month, now, minIndex, onMonth, onOpenYearly, onSaved }: Props) {
  const selected = monthIndex(month);
  const nowIndex = monthIndex(now);
  // Son alti ay icindeyse grafik bugune kadar uzanir; daha eski bir ay secilince o aya kadar.
  const end = nowIndex - selected < WINDOW ? nowIndex : selected;
  const bars: Bar[] = Array.from({ length: WINDOW }, (_, i) => {
    const m = fromIndex(end - (WINDOW - 1) + i);
    return { key: String(monthIndex(m)), label: shortMonthTr(m.month), count: countIn(yearly, m) };
  });

  const goal = goals[now.year] ?? null;
  const target = goal?.targetBooks ?? null;
  const yearPercent = goal?.percentage ?? 0;
  // Aylik hedef, secilen ayin yilindaki yillik hedeften hesaplanir.
  const monthTarget = monthlyTarget(goals[month.year]?.targetBooks ?? null);

  return (
    <View style={styles.gap}>
      {/* Bu yil icin hedef yoksa ilk is hedef belirleme karti */}
      {goal !== null && target === null ? <GoalEditor year={now.year} current={null} onSaved={onSaved} /> : null}

      {/* Yillik hedef */}
      <Pressable onPress={onOpenYearly} accessibilityRole="button" accessibilityLabel="Yıllık hedefi aç">
        <Card style={styles.yearCard}>
          <ProgressRing percent={Math.min(100, yearPercent)} size={128} thickness={11} color={colors.primary} trackColor={RING_TRACK}>
            <Text style={styles.ringPercent}>{target !== null ? `%${Math.round(yearPercent)}` : '–'}</Text>
            <Text style={styles.ringCaption}>Yıllık Hedef</Text>
          </ProgressRing>
          <View style={styles.vDivider} />
          <View style={styles.yearInfo}>
            <View style={styles.row}>
              <SymbolView name={{ ios: 'flag', android: 'flag', web: 'flag' }} size={20} tintColor={colors.primary} />
              <Text style={styles.yearTitle} numberOfLines={1} adjustsFontSizeToFit>
                Yıllık Okuma Hedefim
              </Text>
            </View>
            {goal !== null && target !== null ? (
              <>
                <Text style={styles.yearCount}>
                  <Text style={styles.yearNumber}>{goal.readBooksCount}</Text> / {target} kitap
                </Text>
                <ProgressBar percent={Math.min(100, yearPercent)} color={colors.secondary} />
              </>
            ) : (
              <>
                <Text style={styles.yearEmpty}>
                  {goal === null ? 'Yükleniyor…' : `${now.year} için henüz hedef yok. Yukarıdan belirleyebilirsin.`}
                </Text>
              </>
            )}
          </View>
        </Card>
      </Pressable>

      {/* Toplam / Okunan / Devam eden */}
      <View style={styles.tiles}>
        <Tile icon={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} value={overview?.totalBooks} label="Toplam Kitap" color={colors.primary} />
        <Tile
          icon={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }}
          value={overview ? count(overview, ReadingStatus.Read) : undefined}
          label="Okunan Kitap"
          color={colors.secondary}
        />
        <Tile
          icon={{ ios: 'books.vertical', android: 'auto_stories', web: 'auto_stories' }}
          value={overview ? count(overview, ReadingStatus.Reading) : undefined}
          label="Devam Eden"
          color={colors.primary}
        />
      </View>

      {/* Aylik okuma istatistigi */}
      <Card>
        <CardHeader
          icon={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }}
          title="Aylık Okuma"
          right={
            <Stepper
              compact
              center={<PeriodPicker compact mode="month" value={month} minYear={fromIndex(minIndex).year} max={now} onChange={onMonth} />}
              onPrev={() => onMonth(fromIndex(selected - 1))}
              onNext={() => onMonth(fromIndex(selected + 1))}
              prevDisabled={selected <= minIndex}
              nextDisabled={selected >= nowIndex}
            />
          }
        />
        <MonthChart bars={bars} selectedKey={String(selected)} onSelect={(key) => onMonth(fromIndex(Number(key)))} target={monthTarget} />
        <MonthGoalBox count={countIn(yearly, month)} target={monthTarget} onSetGoal={month.year >= now.year ? onOpenYearly : undefined} />
      </Card>
    </View>
  );
}

export function countIn(yearly: Record<number, YearlyStatisticsDto>, m: YearMonth): number {
  return yearly[m.year]?.months.find((x) => x.month === m.month)?.count ?? 0;
}

const count = (o: OverviewStatisticsDto, s: ReadingStatus) => o.statusCounts.find((x) => x.status === s)?.count ?? 0;

function Tile({ icon, value, label, color }: { icon: Icon; value: number | undefined; label: string; color: string }) {
  return (
    <Card style={styles.tile}>
      <SymbolView name={icon} size={26} tintColor={color} />
      <View style={styles.flex}>
        <Text style={[styles.tileValue, { color }]}>{value ?? '–'}</Text>
        <Text style={styles.tileLabel} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 14 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },

  yearCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringPercent: { fontFamily: fonts.serifBold, fontSize: 34, color: colors.secondary, fontVariant: ['lining-nums'] },
  ringCaption: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  vDivider: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  yearInfo: { flex: 1, gap: 10 },
  yearTitle: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  yearCount: { fontFamily: fonts.sans, fontSize: 17, color: colors.muted },
  yearNumber: { fontFamily: fonts.serifBold, fontSize: 40, color: colors.primary, fontVariant: ['lining-nums'] },
  yearEmpty: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },

  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, padding: 10, borderRadius: 16 },
  tileValue: { fontFamily: fonts.serifBold, fontSize: 28, fontVariant: ['lining-nums'] },
  tileLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.text },

});
