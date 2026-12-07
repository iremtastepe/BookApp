import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme/colors';

type Props = { onPress: () => void; disabled?: boolean };

// Kitap Ekle ekranındaki "Manuel ekle" girişi: kitap kayıtlarda yoksa bilgileri kullanıcı kendisi yazar.
export function ManualAddCard({ onPress, disabled = false }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel="Manuel ekle: kitabın bilgilerini kendin yaz"
      style={({ pressed }) => [styles.card, pressed && styles.pressed, disabled && styles.disabled]}>
      <View style={styles.icon}>
        <SymbolView name={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }} size={22} tintColor={colors.primary} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.title}>Manuel ekle</Text>
        <Text style={styles.text}>Kitap kayıtlarda yoksa adını, yazarını ve kapağını kendin ekle.</Text>
      </View>
      <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={16} tintColor={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  pressed: { backgroundColor: colors.tint },
  disabled: { opacity: 0.5 },
  icon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tint,
  },
  texts: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.bold, fontSize: 16, color: colors.primary },
  text: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 18, color: colors.muted },
});
