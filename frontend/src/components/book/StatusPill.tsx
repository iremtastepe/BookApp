import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text } from 'react-native';

import { ReadingStatus, readingStatusLabels } from '../../api/types';
import { colors, fonts, statusColors } from '../../theme/colors';

type Props = {
  status: ReadingStatus;
  open: boolean;
  onPress: () => void;
  disabled?: boolean;
};

// Kitap basligi altindaki durum dugmesi: durumun kendi renginde. Dokununca durum secimi acilir / kapanir.
export function StatusPill({ status, open, onPress, disabled = false }: Props) {
  const label = readingStatusLabels[status];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={`Okuma durumu: ${label}`}
      accessibilityHint={disabled ? undefined : 'Durumu değiştirmek için dokun'}
      accessibilityState={{ expanded: open, disabled }}
      style={({ pressed }) => [styles.pill, { backgroundColor: statusColors[status] }, pressed && styles.pressed]}>
      <Text style={styles.text} numberOfLines={1}>
        {label}
      </Text>
      {disabled ? null : (
        <SymbolView
          name={open ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={13}
          tintColor={colors.surface}
        />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 6,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pressed: { opacity: 0.85 },
  text: { fontFamily: fonts.bold, fontSize: 12.5, color: colors.surface },
});
