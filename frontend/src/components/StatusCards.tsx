import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddableStatus, ReadingStatus, readingStatusLabels } from '../api/types';
import { colors, fonts } from '../theme/colors';

type Option = { status: AddableStatus; description: string; icon: SymbolViewProps['name'] };

// Kitap eklerken seçilebilen dört durum (iki sütunlu seçilebilir kartlar).
const options: Option[] = [
  {
    status: ReadingStatus.NotStarted,
    description: 'Henüz başlamadım',
    icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
  },
  {
    status: ReadingStatus.NextUp,
    description: 'Sıradaki kitabım',
    icon: { ios: 'clock', android: 'schedule', web: 'schedule' },
  },
  {
    status: ReadingStatus.Reading,
    description: 'Şu an okuyorum',
    icon: { ios: 'book', android: 'menu_book', web: 'menu_book' },
  },
  {
    status: ReadingStatus.Read,
    description: 'Bitirdim',
    icon: { ios: 'checkmark.seal', android: 'verified', web: 'verified' },
  },
];

type Props = {
  value: AddableStatus;
  onChange: (status: AddableStatus) => void;
  disabled?: boolean;
};

export function StatusCards({ value, onChange, disabled = false }: Props) {
  // İki satır, satır başına iki kart (flex: 1). Yüzde genişlik hesabı yok: kartlar her ekran genişliğinde
  // eşit paylaşır ve taşmaz.
  const rows = [options.slice(0, 2), options.slice(2, 4)];

  return (
    <View style={styles.grid}>
      {rows.map((row) => (
        <View key={row[0].status} style={styles.row}>
          {row.map((option) => {
            const selected = option.status === value;
            return (
              <Pressable
                key={option.status}
                onPress={() => onChange(option.status)}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityLabel={`${readingStatusLabels[option.status]}: ${option.description}`}
                accessibilityState={{ selected, disabled }}
                style={({ pressed }) => [
                  styles.card,
                  selected && styles.selected,
                  disabled && styles.disabled,
                  pressed && !disabled && styles.pressed,
                ]}>
                <View style={styles.top}>
                  <SymbolView name={option.icon} size={24} tintColor={selected ? colors.primary : colors.muted} />
                  {selected ? (
                    <SymbolView
                      name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                      size={20}
                      tintColor={colors.primary}
                    />
                  ) : null}
                </View>
                <Text style={[styles.title, selected && styles.selectedTitle]} numberOfLines={1}>
                  {readingStatusLabels[option.status]}
                </Text>
                <Text style={styles.description} numberOfLines={1} adjustsFontSizeToFit>
                  {option.description}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  card: {
    flex: 1,
    minWidth: 0,
    minHeight: 96,
    padding: 12,
    gap: 2,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'space-between',
  },
  selected: { borderColor: colors.primary, backgroundColor: colors.tint },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.85 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  title: { fontFamily: fonts.serif, fontSize: 18, color: colors.text, marginTop: 8 },
  selectedTitle: { color: colors.primary },
  description: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
});
