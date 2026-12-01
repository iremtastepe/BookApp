import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddableStatus, ReadingStatus, readingStatusLabels } from '../api/types';
import { colors, fonts } from '../theme/colors';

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

// Kitap eklerken seçilebilen dört durum. "Sıradaki Kitabım" backend'de NextUp'a karşılık gelir.
// NotStarted ("Okumadım": henüz başlanmamış) ayrı bir durum olarak korunur; bu ekranda seçenek olarak sunulmaz.
export const statusOptions: StatusOption[] = [
  {
    status: ReadingStatus.Read,
    label: 'Okudum',
    description: 'Kitabı bitirdim',
    icon: { ios: 'checkmark.seal', android: 'verified', web: 'verified' },
    accent: colors.secondary,
  },
  {
    status: ReadingStatus.Reading,
    label: 'Okuyorum',
    description: 'Şu an okuyorum',
    icon: { ios: 'book', android: 'menu_book', web: 'menu_book' },
    accent: colors.primary,
  },
  {
    status: ReadingStatus.NextUp,
    label: 'Sıradaki Kitabım',
    description: 'Okumak için sıradaki kitabım',
    icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
    accent: '#8A6A2F',
  },
  {
    status: ReadingStatus.DidNotFinish,
    label: 'Yarım Bıraktım',
    description: 'Başladım ama yarıda bıraktım',
    icon: { ios: 'pause.circle', android: 'pause_circle', web: 'pause_circle' },
    accent: '#5B6B7A',
  },
];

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

// Okuma durumu seçici: dört EŞİT kutu tek satırda (üstte simge, altta ad). Hiçbiri varsayılan seçili değildir;
// seçilmeyenler nötr (beyaz), seçilen kendi rengiyle dolu ve beyaz yazılıdır.
export function StatusCards({ value, onChange, disabled = false }: Props) {
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel="Okuma durumu">
      {statusOptions.map((option) => {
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
  );
}

const styles = StyleSheet.create({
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
