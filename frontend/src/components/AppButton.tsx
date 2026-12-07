import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts } from '../theme/colors';

type Props = { title: string; onPress: () => void; loading?: boolean; disabled?: boolean };

export function AppButton({ title, onPress, loading = false, disabled = false }: Props) {
  const inactive = loading || disabled;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ busy: loading, disabled: inactive }}
      style={({ pressed }) => [styles.button, (pressed || loading) && styles.pressed, disabled && !loading && styles.disabled]}>
      {loading ? (
        <ActivityIndicator color={colors.surface} />
      ) : (
        <Text style={styles.text}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.45 },
  text: { color: colors.surface, fontSize: 22, fontFamily: fonts.serif },
});
