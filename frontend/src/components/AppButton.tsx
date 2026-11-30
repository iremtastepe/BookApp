import { Pressable, StyleSheet, Text } from 'react-native';
import { colors, fonts } from '../theme/colors';

type Props = { title: string; onPress: () => void };

export function AppButton({ title, onPress }: Props) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <Text style={styles.text}>{title}</Text>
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
  text: { color: colors.surface, fontSize: 20, fontFamily: fonts.serif },
});