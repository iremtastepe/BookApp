// "Yıllık Hedef" sekmesi: secilen yilin hedefi (buyuk halka), durum, uc kucuk sayi, her zaman acik hedef
// belirleme karti ve yilin 12 ayinda bitirilen kitaplar (aylik hedef cizgisiyle). Hedef yoksa once belirleme
// karti gelir.

import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { goalStatus, maxGoalYear, MIN_GOAL_YEAR, monthlyTarget, neededPace, shortMonthTr } from '../../api/goals';
import { AnnualReadingGoalDto, YearlyStatisticsDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { ProgressRing } from '../ProgressRing';
import { GoalEditor } from './GoalEditor';
import { YearMonth } from './GoalOverview';
import { Bar, Card, CardHeader, MonthChart, RING_TRACK } from './parts';
import { PeriodPicker } from './PeriodPicker';

type Props = {
  year: number;
  now: YearMonth;
  goal: AnnualReadingGoalDto | null; // null: yukleniyor
  yearly: YearlyStatisticsDto | null;
  onYear: (year: number) => void;
  onSaved: (goal: AnnualReadingGoalDto) => void;
};

export function GoalYearly({ year, now, goal, yearly, onYear, onSaved }: Props) {
  const target = goal?.targetBooks ?? null;
  const percent = goal?.percentage ?? 0;
  const status = goal ? goalStatus(goal) : null;
  const pace = goal ? neededPace(goal) : null;
  // Biten yillarin hedefi degistirilemez; yalnizca bu yil ve gelecek yil icin hedef karti gorunur.
  const editable = year >= now.year;
  const selectedMonth = year === now.year ? String(now.month) : null;

  const bars: Bar[] = Array.from({ length: 12 }, (_, i) => ({
    key: String(i + 1),
    label: shortMonthTr(i + 1).charAt(0),
    count: yearly?.months.find((m) => m.month === i + 1)?.count ?? 0,
  }));

  return (
    <View style={styles.gap}>
      <PeriodPicker
        mode="year"
        value={{ year, month: 1 }}
        minYear={MIN_GOAL_YEAR}
        max={{ year: maxGoalYear(), month: 12 }}
        onChange={(v) => onYear(v.year)}
      />

      {editable && goal !== null && target === null ? <GoalEditor year={year} current={null} onSaved={onSaved} /> : null}

      <Card style={styles.hero}>
        {goal === null ? (
          <ActivityIndicator color={colors.primary} style={styles.loading} />
        ) : (
          <>
            <ProgressRing percent={Math.min(100, percent)} size={176} thickness={14} color={colors.primary} trackColor={RING_TRACK}>
              <Text style={styles.ringNumber}>{goal.readBooksCount}</Text>
              <Text style={styles.ringCaption}>{target !== null ? `/ ${target} kitap` : 'kitap bitirdin'}</Text>
              {target !== null ? <Text style={styles.ringPercent}>%{Math.round(percent)}</Text> : null}
            </ProgressRing>

            {status !== null ? (
              <View style={[styles.status, statusStyle[status.tone]]}>
                <Text style={[styles.statusText, statusTextStyle[status.tone]]}>{status.text}</Text>
              </View>
            ) : (
              <Text style={styles.invite}>{editable ? 'Hedefini yukarıdan belirleyince ilerlemen burada görünür.' : `${year} için bir hedef belirlenmemişti.`}</Text>
            )}

            {target !== null ? (
              <View style={styles.stats}>
                <Stat value={String(goal.remainingBooks ?? 0)} label="Kalan" />
                <View style={styles.divider} />
                <Stat value={pace?.value ?? '–'} label={pace?.label ?? 'Gereken tempo'} />
                <View style={styles.divider} />
                <Stat value={String(monthlyTarget(target))} label="Aylık hedef" />
              </View>
            ) : null}
          </>
        )}
      </Card>

      {editable && goal !== null && target !== null ? <GoalEditor year={year} current={target} onSaved={onSaved} /> : null}

      <Card>
        <CardHeader icon={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} title={`${year} Ay Ay Okuduklarım`} />
        <MonthChart bars={bars} selectedKey={selectedMonth} target={monthlyTarget(target)} height={120} />
        {yearly !== null && yearly.unknownMonthCount > 0 ? (
          <Text style={styles.note}>Ayı bilinmeyen {yearly.unknownMonthCount} kitap grafikte yok ama yıllık toplamda sayılır.</Text>
        ) : null}
      </Card>
    </View>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 14 },
  loading: { height: 280 },

  hero: { alignItems: 'center', gap: 16, paddingVertical: 22 },
  ringNumber: { fontFamily: fonts.serifBold, fontSize: 56, color: colors.primary, fontVariant: ['lining-nums'] },
  ringCaption: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  ringPercent: { fontFamily: fonts.bold, fontSize: 14, color: colors.secondary, marginTop: 2 },

  status: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontFamily: fonts.bold, fontSize: 13 },
  invite: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textAlign: 'center' },

  stats: { flexDirection: 'row', alignSelf: 'stretch', paddingVertical: 12, borderRadius: 16, backgroundColor: palette.cream },
  stat: { flex: 1, alignItems: 'center', paddingHorizontal: 4 },
  statValue: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.primary, fontVariant: ['lining-nums'] },
  statLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  divider: { width: 1, marginVertical: 4, backgroundColor: colors.border },

  note: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted },
});

const statusStyle = StyleSheet.create({
  good: { backgroundColor: palette.secondaryTint },
  neutral: { backgroundColor: palette.cream },
  behind: { backgroundColor: '#F6E7E4' },
});

const statusTextStyle = StyleSheet.create({
  good: { color: colors.secondary },
  neutral: { color: colors.text },
  behind: { color: palette.danger },
});
