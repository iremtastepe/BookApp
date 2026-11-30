import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, TextInputProps, View } from 'react-native';
import { colors } from '../theme/colors';

type Props = TextInputProps & {
  icon: SymbolViewProps['name'];
  isPassword?: boolean;
};

export function AppInput({ icon, isPassword = false, ...inputProps }: Props) {
  const [hidden, setHidden] = useState(true);

  return (
    <View style={styles.box}>
      <SymbolView name={icon} size={22} tintColor={colors.secondary} />
      <TextInput
        style={styles.input}
        placeholderTextColor={colors.muted}
        secureTextEntry={isPassword && hidden}
        autoCapitalize="none"
        autoCorrect={false}
        {...inputProps}
      />
      {isPassword && (
        <Pressable
          onPress={() => setHidden(!hidden)}
          hitSlop={12}
          accessibilityLabel={hidden ? 'Şifreyi göster' : 'Şifreyi gizle'}>
          <SymbolView
            name={
              hidden
                ? { ios: 'eye', android: 'visibility', web: 'visibility' }
                : { ios: 'eye.slash', android: 'visibility_off', web: 'visibility_off' }
            }
            size={22}
            tintColor={colors.secondary}
          />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    height: 56,
    paddingHorizontal: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
  },
  input: { flex: 1, height: '100%', fontSize: 16, color: colors.text },
});