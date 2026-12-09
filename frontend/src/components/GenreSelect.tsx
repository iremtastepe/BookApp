// Acilir kapanir tur secici: kapaliyken tek satir (secili tur veya "Tür seç"), dokununca tur haplari acilir;
// bir tur secilince yeniden kapanir. Tur listesi ekrani kaplamasin diye kitap yonetiminde ve elle eklemede kullanilir.

import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme/colors';
import { GenreChips } from './GenreChips';

type Props = {
  value: string | null;
  onSelect: (genre: string) => void;
  disabled?: boolean;
  placeholder?: string;
};

export function GenreSelect({ value, onSelect, disabled = false, placeholder = 'Tür seç' }: Props) {
  const [open, setOpen] = useState(false);

  function select(genre: string) {
    setOpen(false);
    onSelect(genre);
  }

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ expanded: open, disabled }}
        accessibilityLabel={value !== null ? `Tür: ${value}. Değiştirmek için dokun.` : placeholder}
        style={({ pressed }) => [styles.field, open && styles.fieldOpen, disabled && styles.disabled, pressed && styles.pressed]}>
        <SymbolView name={{ ios: 'tag', android: 'sell', web: 'sell' }} size={18} tintColor={colors.primary} />
        <Text style={[styles.value, value === null && styles.placeholder]} numberOfLines={1}>
          {value ?? placeholder}
        </Text>
        <SymbolView
          name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={18}
          tintColor={colors.muted}
        />
      </Pressable>
      {open ? <GenreChips value={value} onSelect={select} disabled={disabled} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 10 },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 46,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
  },
  fieldOpen: { borderColor: colors.primary },
  disabled: { opacity: 0.5 },
  pressed: { opacity: 0.75 },
  value: { flex: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  placeholder: { fontFamily: fonts.sans, color: colors.muted },
});
