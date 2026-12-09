// Tur secimi: listedeki turler yan yana haplar halinde, secili olan mor dolgulu.
// Kitap yonetim ekrani, elle kitap ekleme ve "turleri tamamla" ekrani ortak kullanir.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { GENRES } from '../api/genres';
import { colors, fonts } from '../theme/colors';
import { palette } from '../theme/tokens';

type Props = {
  value: string | null;
  onSelect: (genre: string) => void;
  disabled?: boolean;
  busy?: string | null; // kaydedilmekte olan tur (soluk gosterilir)
};

export function GenreChips({ value, onSelect, disabled = false, busy = null }: Props) {
  return (
    <View style={styles.wrap} accessibilityRole="radiogroup">
      {GENRES.map((genre) => {
        const active = genre === value;
        return (
          <Pressable
            key={genre}
            onPress={() => onSelect(genre)}
            disabled={disabled}
            accessibilityRole="radio"
            accessibilityState={{ selected: active, disabled }}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              disabled && !active && styles.disabled,
              (pressed || busy === genre) && styles.pressed,
            ]}>
            <Text style={[styles.text, active && styles.textActive]}>{genre}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: palette.paper,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.7 },
  text: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  textActive: { fontFamily: fonts.bold, color: palette.paper },
});
