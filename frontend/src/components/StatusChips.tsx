import { Pressable, StyleSheet, Text, View } from 'react-native';

import { AddableStatus, ReadingStatus, readingStatusLabels } from '../api/types';
import { colors, fonts } from '../theme/colors';

// Kitap eklerken seçilebilen başlangıç durumları. Okudum ve Bıraktım tarih/ayrı akış istediği için yok.
const options: AddableStatus[] = [ReadingStatus.NotStarted, ReadingStatus.NextUp, ReadingStatus.Reading];

type Props = {
  value: AddableStatus;
  onChange: (status: AddableStatus) => void;
  disabled?: boolean;
};

export function StatusChips({ value, onChange, disabled = false }: Props) {
  return (
    <View style={styles.row}>
      {options.map((status) => {
        const selected = status === value;
        return (
          <Pressable
            key={status}
            onPress={() => onChange(status)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected, disabled }}
            style={[styles.chip, selected && styles.selected, disabled && styles.disabled]}>
            <Text style={[styles.text, selected && styles.selectedText]} numberOfLines={1} adjustsFontSizeToFit>
              {readingStatusLabels[status]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.tint,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  disabled: { opacity: 0.5 },
  text: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  selectedText: { color: colors.surface, fontFamily: fonts.bold },
});
