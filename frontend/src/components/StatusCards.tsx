import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddableStatus, ReadingStatus, readingStatusLabels } from '../api/types';
import { colors, fonts, statusColors } from '../theme/colors';

export type StatusOption = {
  status: AddableStatus;
  // Ekranda görünen kısa ad.
  label: string;
  // Yalnızca ekran okuyucu için kısa açıklama.
  description: string;
  icon: SymbolViewProps['name'];
  // Seçili durumda zemin rengi (Lunera paletiyle uyumlu, birbirinden ayrışan tonlar).
  accent: string;
};

// Beş okuma durumu; ekranda üç + iki düzeninde gösterilir. Hem kitap eklemede hem kitap yönetiminde kullanılır.
export const statusOptions: StatusOption[] = [
  {
    status: ReadingStatus.NotStarted,
    label: 'Okumadım',
    description: 'Henüz okumadım',
    icon: { ios: 'books.vertical', android: 'shelves', web: 'shelves' },
    accent: statusColors[ReadingStatus.NotStarted],
  },
  {
    status: ReadingStatus.Reading,
    label: 'Okuyorum',
    description: 'Şu an okuyorum',
    icon: { ios: 'book', android: 'menu_book', web: 'menu_book' },
    accent: statusColors[ReadingStatus.Reading],
  },
  {
    status: ReadingStatus.NextUp,
    label: 'Sıradakiler',
    description: 'Okumak için sıraya aldım',
    icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
    accent: statusColors[ReadingStatus.NextUp],
  },
  {
    status: ReadingStatus.Read,
    label: 'Okuduklarım',
    description: 'Kitabı bitirdim',
    icon: { ios: 'checkmark.seal', android: 'verified', web: 'verified' },
    accent: statusColors[ReadingStatus.Read],
  },
  {
    status: ReadingStatus.DidNotFinish,
    label: 'Yarım Bıraktıklarım',
    description: 'Başladım ama yarıda bıraktım',
    icon: { ios: 'pause.circle', android: 'pause_circle', web: 'pause_circle' },
    accent: statusColors[ReadingStatus.DidNotFinish],
  },
];

const ROWS = [statusOptions.slice(0, 3), statusOptions.slice(3)];

export const statusOption = (status: AddableStatus): StatusOption | undefined =>
  statusOptions.find((option) => option.status === status);

export const statusLabel = (status: AddableStatus): string =>
  statusOption(status)?.label ?? readingStatusLabels[status];

type Props = {
  // null: henüz hiçbir durum seçilmedi (hiçbiri vurgulanmaz).
  value: AddableStatus | null;
  onChange: (status: AddableStatus) => void;
  disabled?: boolean;
};

// Okuma durumu seçici: üstte üç, altta iki kutu (üstte simge, altta ad). Seçilmeyenler nötr (beyaz),
// seçilen kendi rengiyle dolu ve beyaz yazılıdır.
export function StatusCards({ value, onChange, disabled = false }: Props) {
  return (
    <View style={styles.rows} accessibilityRole="radiogroup" accessibilityLabel="Okuma durumu">
      {ROWS.map((row) => (
        <View key={row[0].status} style={styles.row}>
          {row.map((option) => {
            const selected = option.status === value;
            return (
              <Pressable
                key={option.status}
                onPress={() => onChange(option.status)}
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityLabel={option.label}
                accessibilityHint={option.description}
                accessibilityState={{ selected, disabled }}
                style={({ pressed }) => [
                  styles.tile,
                  selected && { backgroundColor: option.accent, borderColor: option.accent },
                  disabled && !selected && styles.disabled,
                  pressed && !disabled && styles.pressed,
                ]}>
                <View style={[styles.iconCircle, selected && styles.iconCircleSelected]}>
                  <SymbolView name={option.icon} size={22} tintColor={selected ? colors.surface : option.accent} />
                </View>
                <Text style={[styles.label, selected && styles.labelSelected]} numberOfLines={2}>
                  {option.label}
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
  rows: { gap: 8 },
  row: { flexDirection: 'row', gap: 8 },
  tile: {
    flex: 1,
    minWidth: 0,
    minHeight: 92,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 4,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tint,
  },
  iconCircleSelected: { backgroundColor: 'rgba(255,255,255,0.2)' },
  label: {
    fontFamily: fonts.bold,
    fontSize: 12.5,
    lineHeight: 16,
    textAlign: 'center',
    color: colors.text,
  },
  labelSelected: { color: colors.surface },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.85 },
});
