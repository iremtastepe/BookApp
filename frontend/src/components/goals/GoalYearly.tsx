// "Yıllık Hedef" sekmesi: secilen yilin hedefi (buyuk halka), durum, uc kucuk sayi, her zaman acik hedef
// belirleme karti ve yilin 12 ayinda bitirilen kitaplar (aylik hedef cizgisiyle). Hedef yoksa once belirleme
// karti gelir.

import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { goalStatus, maxGoalYear, MIN_GOAL_YEAR, monthlyTarget, neededPace, shortMonthTr } from '../../api/goals';
import { AnnualReadingGoalDto, YearlyStatisticsDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { ProgressRing } from '../ProgressRing';
import { GoalEditor } from './GoalEditor';
import { BookStack } from './Illustrations';
import { YearMonth } from './GoalOverview';
import { Bar, Card, CardHeader, Icon, MonthChart, RING_TRACK } from './parts';
import { PeriodPicker } from './PeriodPicker';

type Props = {
  year: number;
  now: YearMonth;
  goal: AnnualReadingGoalDto | null; // null: yukleniyor
  yearly: YearlyStatisticsDto | null;
  onYear: (year: number) => void;
  onSaved: (goal: AnnualReadingGoalDto) => void;
  // Hedef degistirme karti acik mi (secili yil icin). Ana Sayfa'daki "Hedefi Düzenle" de bunu acar.
  editorOpen: boolean;
  onEditor: (open: boolean) => void;
};

export function GoalYearly({ year, now, goal, yearly, onYear, onSaved, editorOpen, onEditor }: Props) {
  const target = goal?.targetBooks ?? null;
  const percent = goal?.percentage ?? 0;
  const status = goal ? goalStatus(goal) : null;
  const pace = goal ? neededPace(goal) : null;
  // Biten yillarin hedefi degistirilemez; yalnizca bu yil ve gelecek yil icin hedef karti gorunur.
  const editable = year >= now.year;
  const selectedMonth = year === now.year ? String(now.month) : null;
  const remaining = goal?.remainingBooks ?? 0;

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
            <View style={styles.heroRow}>
              <ProgressRing percent={Math.min(100, percent)} size={160} thickness={13} color={colors.primary} trackColor={RING_TRACK}>
                <Text style={styles.ringNumber}>{goal.readBooksCount}</Text>
                <Text style={styles.ringCaption}>{target !== null ? `/ ${target} kitap` : 'kitap bitirdin'}</Text>
                {target !== null ? <Text style={styles.ringPercent}>%{Math.round(percent)}</Text> : null}
              </ProgressRing>
              <View style={styles.heroDivider} />
              <BookStack width={112} variant="plant" />
            </View>

            {status !== null ? (
              <View style={[styles.status, statusStyle[status.tone]]}>
                <Text style={[styles.statusText, statusTextStyle[status.tone]]}>{status.text}</Text>
              </View>
            ) : (
              <Text style={styles.invite}>{editable ? 'Hedefini yukarıdan belirleyince ilerlemen burada görünür.' : `${year} için bir hedef belirlenmemişti.`}</Text>
            )}

          </>
        )}
      </Card>

      {goal !== null && target !== null ? (
        <Card>
          <CardHeader
            icon={{ ios: 'scope', android: 'track_changes', web: 'track_changes' }}
            title={remaining === 0 ? 'Hedefini Tamamladın' : 'Hedefine Ulaşmak İçin'}
          />
          <View style={styles.big}>
            <SymbolView name={{ ios: 'book', android: 'menu_book', web: 'menu_book' }} size={30} tintColor={colors.primary} />
            <View style={styles.flex}>
              <Text style={styles.bigValue}>{remaining === 0 ? `${goal.readBooksCount} kitap` : `${remaining} kitap`}</Text>
              <Text style={styles.bigLabel}>
                {remaining === 0
                  ? `${year} hedefin ${target} kitaptı; hepsini okudun.`
                  : year < now.year
                    ? 'Yıl bittiğinde hedefe kalan kitap sayısı.'
                    : 'Yıllık hedefini tamamlamak için kalan kitap sayısı.'}
              </Text>
            </View>
          </View>
          <View style={styles.tiles}>
            {pace !== null ? (
              <MiniStat icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} value={pace.value} label={pace.label} />
            ) : (
              <MiniStat icon={{ ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }} value={String(goal.readBooksCount)} label="Okunan" />
            )}
            <MiniStat icon={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} value={String(monthlyTarget(target))} label="Aylık hedef" />
          </View>

          {editable ? (
            editorOpen ? null : (
              <Pressable
                onPress={() => onEditor(true)}
                accessibilityRole="button"
                style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}>
                <SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={18} tintColor="#FBF4E8" />
                <Text style={styles.editText}>{year} Hedefini Değiştir</Text>
              </Pressable>
            )
          ) : null}
        </Card>
      ) : null}

      {editable && editorOpen && goal !== null && target !== null ? (
        <GoalEditor
          year={year}
          current={target}
          onSaved={(saved) => {
            onSaved(saved);
            onEditor(false);
          }}
        />
      ) : null}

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

function MiniStat({ icon, value, label }: { icon: Icon; value: string; label: string }) {
  return (
    <View style={styles.mini}>
      <SymbolView name={icon} size={22} tintColor={colors.primary} />
      <View style={styles.flex}>
        <Text style={styles.miniValue}>{value}</Text>
        <Text style={styles.miniLabel} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  gap: { gap: 14 },
  loading: { height: 280 },

  hero: { alignItems: 'center', gap: 16, paddingVertical: 22 },
  heroRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, alignSelf: 'stretch' },
  heroDivider: { width: 1, alignSelf: 'stretch', marginVertical: 12, backgroundColor: colors.border },
  ringNumber: { fontFamily: fonts.serifBold, fontSize: 56, color: colors.primary, fontVariant: ['lining-nums'] },
  ringCaption: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  ringPercent: { fontFamily: fonts.bold, fontSize: 14, color: colors.secondary, marginTop: 2 },

  status: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontFamily: fonts.bold, fontSize: 13 },
  invite: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textAlign: 'center' },

  flex: { flex: 1 },
  pressed: { opacity: 0.85 },
  big: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, backgroundColor: palette.primaryTint },
  bigValue: { fontFamily: fonts.serifBold, fontSize: 32, color: colors.primary, fontVariant: ['lining-nums'] },
  bigLabel: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  tiles: { flexDirection: 'row', gap: 10 },
  mini: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 16, backgroundColor: palette.cream },
  miniValue: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.primary, fontVariant: ['lining-nums'] },
  miniLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.primary,
  },
  editText: { fontFamily: fonts.bold, fontSize: 16, color: '#FBF4E8' },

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
