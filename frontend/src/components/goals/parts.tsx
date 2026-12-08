// Hedeflerim ekraninin ortak parcalari: kart, sekmeler, ok'lu secici, aylik cubuk grafik ve aylik hedef kutusu.

import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { percentOf } from '../../api/goals';
import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { ProgressBar } from '../ProgressBar';

export type Icon = SymbolViewProps['name'];

export const RING_TRACK = '#EFE4D6';
const shadow = { shadowColor: '#5A3A35', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

// Kart basligi: ikon + baslik, sagda istege bagli icerik.
export function CardHeader({ icon, title, right }: { icon: Icon; title: string; right?: ReactNode }) {
  return (
    <View style={styles.cardHeader}>
      <SymbolView name={icon} size={22} tintColor={colors.primary} />
      <Text style={styles.cardTitle} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Text>
      {right}
    </View>
  );
}

// Ustteki sekmeler: secili olan bordo dolgulu.
export function GoalTabs<T extends string>({ tabs, value, onChange }: { tabs: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {tabs.map((t) => {
        const selected = t.key === value;
        return (
          <Pressable
            key={t.key}
            onPress={() => onChange(t.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.tab, selected && styles.tabSelected, pressed && !selected && styles.pressed]}>
            <Text style={[styles.tabText, selected && styles.tabTextSelected]} numberOfLines={1} adjustsFontSizeToFit>
              {t.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// "‹ Kasım ›" gibi ok'lu secici. compact: kart basligindaki kucuk hali. center verilirse ortadaki yazi
// yerine o gosterilir (ornegin dokununca acilan ay secici).
export function Stepper({
  label = '',
  center,
  onPrev,
  onNext,
  prevDisabled,
  nextDisabled,
  compact = false,
}: {
  label?: string;
  center?: ReactNode;
  onPrev: () => void;
  onNext: () => void;
  prevDisabled?: boolean;
  nextDisabled?: boolean;
  compact?: boolean;
}) {
  return (
    <View style={[styles.stepper, compact && styles.stepperCompact]}>
      <Arrow back disabled={prevDisabled} onPress={onPrev} compact={compact} />
      {center ?? (
        <View style={[styles.stepperLabel, compact && styles.stepperLabelCompact]}>
          <Text style={[styles.stepperText, compact && styles.stepperTextCompact]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      )}
      <Arrow disabled={nextDisabled} onPress={onNext} compact={compact} />
    </View>
  );
}

function Arrow({ back = false, disabled = false, onPress, compact }: { back?: boolean; disabled?: boolean; onPress: () => void; compact: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={10}
      accessibilityRole="button"
      accessibilityLabel={back ? 'Önceki' : 'Sonraki'}
      style={({ pressed }) => [styles.arrow, compact && styles.arrowCompact, disabled && styles.disabled, pressed && styles.pressed]}>
      <SymbolView
        name={back ? { ios: 'chevron.left', android: 'chevron_left', web: 'chevron_left' } : { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
        size={compact ? 16 : 20}
        tintColor={colors.text}
      />
    </Pressable>
  );
}

export type Bar = { key: string; label: string; count: number };

// Tek seri cubuk grafik: secili cubuk yesil, digerleri keten. Cubuga dokununca o ay secilir.
// target verilirse aylik hedef kesik cizgiyle gosterilir.
export function MonthChart({
  bars,
  selectedKey,
  onSelect,
  target = null,
  height = 132,
}: {
  bars: Bar[];
  selectedKey: string | null;
  onSelect?: (key: string) => void;
  target?: number | null;
  height?: number;
}) {
  const peak = Math.max(4, target ?? 0, ...bars.map((b) => b.count));
  const step = peak <= 5 ? 1 : Math.ceil(peak / 4);
  const top = Math.ceil(peak / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step);
  const y = (v: number) => (v / top) * height;

  return (
    <View style={styles.chart}>
      <View style={[styles.axis, { height }]}>
        {ticks.map((t) => (
          <Text key={t} style={[styles.tick, { bottom: y(t) - 7 }]}>
            {t}
          </Text>
        ))}
      </View>

      <View style={styles.flex}>
        <View style={[styles.plot, { height }]}>
          {ticks.map((t) => (
            <View key={t} style={[styles.grid, { bottom: y(t) }, t === 0 && styles.baseline]} />
          ))}
          {target !== null ? (
            <View style={[styles.targetLine, { bottom: y(target) }]} pointerEvents="none" />
          ) : null}

          <View style={styles.bars}>
            {bars.map((b) => {
              const selected = b.key === selectedKey;
              return (
                <Pressable
                  key={b.key}
                  onPress={onSelect ? () => onSelect(b.key) : undefined}
                  disabled={!onSelect}
                  accessibilityRole="button"
                  accessibilityLabel={`${b.label}: ${b.count} kitap`}
                  style={styles.barSlot}>
                  {selected ? <Text style={styles.barValue}>{b.count}</Text> : null}
                  <View style={[styles.bar, { height: Math.max(b.count > 0 ? 4 : 0, y(b.count)) }, selected ? styles.barSelected : styles.barIdle]} />
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.labels}>
          {bars.map((b) => (
            <Text key={b.key} style={[styles.barLabel, b.key === selectedKey && styles.barLabelSelected]} numberOfLines={1}>
              {b.label}
            </Text>
          ))}
        </View>

        {/* Hedef cizgisinin aciklamasi grafigin altinda: cubuk ustundeki sayiyla cakismaz. */}
        {target !== null ? (
          <View style={styles.legend}>
            <View style={styles.legendLine} />
            <Text style={styles.legendText}>Aylık hedef: {target} kitap</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

// Yesil zeminli kucuk kutu: "Aylık Hedefim 4 / 6 kitap  %66" ve ilerleme cubugu.
// onSetGoal verilmezse (biten yil) hedef belirleme baglantisi gosterilmez.
export function MonthGoalBox({ count, target, onSetGoal }: { count: number; target: number | null; onSetGoal?: () => void }) {
  const percent = percentOf(count, target);
  return (
    <View style={styles.monthGoal}>
      <SymbolView name={{ ios: 'scope', android: 'track_changes', web: 'track_changes' }} size={30} tintColor={colors.secondary} />
      <View style={styles.flex}>
        <Text style={styles.monthGoalTitle}>Aylık Hedefim</Text>
        {target !== null ? (
          <View style={styles.monthGoalRow}>
            <Text style={styles.monthGoalCount}>
              <Text style={styles.monthGoalNumber}>{count}</Text> / {target} kitap
            </Text>
            <View style={styles.flex}>
              <ProgressBar percent={Math.min(100, percent)} color={colors.secondary} />
            </View>
          </View>
        ) : onSetGoal ? (
          <Pressable onPress={onSetGoal} hitSlop={8} accessibilityRole="button">
            <Text style={styles.link}>Yıllık hedef belirleyince burada görünür →</Text>
          </Pressable>
        ) : (
          <Text style={styles.noGoal}>O yıl için bir hedef belirlenmemişti.</Text>
        )}
      </View>
      {target !== null ? <Text style={styles.monthGoalPercent}>%{percent}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pressed: { opacity: 0.75 },
  disabled: { opacity: 0.3 },

  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 16, gap: 14, ...shadow },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { flex: 1, fontFamily: fonts.serifBold, fontSize: 22, color: colors.primary },

  tabs: { flexDirection: 'row', gap: 8 },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 11,
    paddingHorizontal: 6,
    borderRadius: 999,
    backgroundColor: palette.cream,
  },
  tabSelected: { backgroundColor: colors.primary, ...shadow },
  tabText: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  tabTextSelected: { fontFamily: fonts.bold, color: '#FBF4E8' },

  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  stepperCompact: { gap: 4 },
  arrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  arrowCompact: { width: 26, height: 26, borderWidth: 0, backgroundColor: 'transparent' },
  stepperLabel: { minWidth: 120, alignItems: 'center' },
  stepperLabelCompact: { minWidth: 74, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: palette.cream },
  stepperText: { fontFamily: fonts.serifBold, fontSize: 24, color: colors.text, fontVariant: ['lining-nums'] },
  stepperTextCompact: { fontFamily: fonts.sans, fontSize: 14 },

  chart: { flexDirection: 'row', gap: 6 },
  axis: { width: 18, marginTop: 18 },
  tick: { position: 'absolute', right: 0, fontFamily: fonts.sans, fontSize: 11, color: colors.muted },
  plot: { marginTop: 18 },
  grid: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: '#EFE6DA' },
  baseline: { backgroundColor: colors.border },
  targetLine: { position: 'absolute', left: 0, right: 0, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: palette.rose },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6, marginTop: 8 },
  legendLine: { width: 18, height: 0, borderTopWidth: 1.5, borderStyle: 'dashed', borderColor: palette.rose },
  legendText: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted },
  bars: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: '100%' },
  bar: { width: '62%', maxWidth: 42, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barIdle: { backgroundColor: '#E9DFD2' },
  barSelected: { backgroundColor: colors.secondary },
  barValue: { fontFamily: fonts.bold, fontSize: 12, color: colors.text, marginBottom: 3 },
  labels: { flexDirection: 'row', gap: 2, marginTop: 6 },
  barLabel: { flex: 1, textAlign: 'center', fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  barLabelSelected: { fontFamily: fonts.bold, color: colors.text },

  monthGoal: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: palette.secondaryTint,
  },
  monthGoalTitle: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  monthGoalRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  monthGoalCount: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted },
  monthGoalNumber: { fontFamily: fonts.serifBold, fontSize: 30, color: colors.primary, fontVariant: ['lining-nums'] },
  monthGoalPercent: { fontFamily: fonts.serifBold, fontSize: 24, color: colors.secondary, alignSelf: 'flex-start', fontVariant: ['lining-nums'] },
  link: { fontFamily: fonts.sans, fontSize: 13, color: colors.secondary, marginTop: 2 },
  noGoal: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 2 },
});
