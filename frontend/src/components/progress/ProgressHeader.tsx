// İlerlemen ekraninin ust bolumu: baslik, alt baslik, kitap yigini cizimi ve dort alt sekme
// (Genel Bakış, Hedefler, İstatistikler, Başarılar). Her alt sayfa bunu kendi kaydirma alaninin en ustune koyar.

import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes } from '../../theme/tokens';
import { BookStack } from '../goals/Illustrations';
import { Icon } from '../goals/parts';

export type ProgressTab = 'overview' | 'goals' | 'stats' | 'achievements';

export const progressTabs: { key: ProgressTab; label: string; icon: Icon }[] = [
  { key: 'overview', label: 'Genel Bakış', icon: { ios: 'house', android: 'home', web: 'home' } },
  { key: 'goals', label: 'Hedefler', icon: { ios: 'target', android: 'track_changes', web: 'track_changes' } },
  { key: 'stats', label: 'İstatistikler', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' } },
  { key: 'achievements', label: 'Başarılar', icon: { ios: 'rosette', android: 'military_tech', web: 'military_tech' } },
];

export const toProgressTab = (value: string | undefined): ProgressTab =>
  progressTabs.find((t) => t.key === value)?.key ?? 'overview';

// Bu genislikten dar ekranlarda sekme ikonu yazinin ustunde durur (dort sekme tek satira sigsin).
const INLINE_MIN = 430;

export function ProgressHeader({ tab, onTab }: { tab: ProgressTab; onTab: (tab: ProgressTab) => void }) {
  const inline = useWindowDimensions().width >= INLINE_MIN;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.decor} pointerEvents="none">
          <BookStack width={inline ? 118 : 96} variant="cup" />
        </View>
        <SymbolView name={{ ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }} size={30} tintColor={colors.primary} />
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            İlerlemen
          </Text>
          <Text style={styles.subtitle}>Okuma yolculuğundaki gelişimini keşfet.</Text>
        </View>
      </View>

      <View style={styles.tabs} accessibilityRole="tablist">
        {progressTabs.map((t) => {
          const selected = t.key === tab;
          return (
            <Pressable
              key={t.key}
              onPress={() => onTab(t.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={t.label}
              style={({ pressed }) => [
                styles.tab,
                inline ? styles.tabInline : styles.tabStacked,
                selected && styles.tabSelected,
                pressed && !selected && styles.pressed,
              ]}>
              <SymbolView name={t.icon} size={inline ? 18 : 17} tintColor={selected ? palette.paper : colors.primary} />
              <Text
                style={[styles.tabText, !inline && styles.tabTextStacked, selected && styles.tabTextSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit>
                {t.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const shadow = { shadowColor: '#5A3A35', shadowOpacity: 0.07, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 };

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 84 },
  decor: { position: 'absolute', right: -8, bottom: -4, opacity: 0.95 },
  headerText: { flex: 1, paddingRight: 84 },
  title: { ...titleSizes.screenTitle, color: colors.primary },
  subtitle: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },

  tabs: {
    flexDirection: 'row',
    gap: 4,
    padding: 5,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 999 },
  tabInline: { flexDirection: 'row', gap: 6, paddingVertical: 11, paddingHorizontal: 6 },
  tabStacked: { gap: 3, paddingVertical: 8, paddingHorizontal: 2 },
  tabSelected: { backgroundColor: colors.primary },
  pressed: { backgroundColor: palette.blush },
  tabText: { fontFamily: fonts.serif, fontSize: 17, color: colors.primary },
  tabTextStacked: { fontFamily: fonts.bold, fontSize: 11.5 },
  tabTextSelected: { color: palette.paper },
});
