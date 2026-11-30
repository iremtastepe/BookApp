import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme/colors';

type Props = {
  password: string;
};

export function PasswordStrength({ password }: Props) {
  if (password.length === 0) {
    return null;
  }

  const rules = [
    {
      label: 'En az 8 karakter',
      valid: password.length >= 8,
    },
    {
      label: 'En az bir büyük harf',
      valid: /[A-ZÇĞİÖŞÜ]/.test(password),
    },
    {
      label: 'En az bir küçük harf',
      valid: /[a-zçğıöşü]/.test(password),
    },
    {
      label: 'En az bir rakam',
      valid: /[0-9]/.test(password),
    },
    {
      label: 'En az bir özel karakter',
      valid: /[^\p{L}\p{N}\s]/u.test(password),
    },
  ];

  const score = rules.filter((rule) => rule.valid).length;

  const strengthColor =
    score === 5
      ? colors.secondary
      : score >= 3
        ? '#B48D46'
        : '#A75A5A';

  const strengthLabel =
    score === 5
      ? 'Tüm öneriler sağlandı'
      : score >= 3
        ? 'Orta'
        : 'Zayıf';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>
          Güçlü bir şifre oluştur
        </Text>

        <Text
          style={[
            styles.strengthLabel,
            { color: strengthColor },
          ]}>
          {strengthLabel}
        </Text>
      </View>

      <View style={styles.progress}>
        {rules.map((rule, index) => (
          <View
            key={rule.label}
            style={[
              styles.segment,
              {
                backgroundColor:
                  index < score
                    ? strengthColor
                    : colors.border,
              },
            ]}
          />
        ))}
      </View>

      <View style={styles.rules}>
        {rules.map((rule) => (
          <View key={rule.label} style={styles.rule}>
            <SymbolView
              name={
                rule.valid
                  ? {
                      ios: 'checkmark.circle.fill',
                      android: 'check_circle',
                      web: 'check_circle',
                    }
                  : {
                      ios: 'circle',
                      android: 'radio_button_unchecked',
                      web: 'radio_button_unchecked',
                    }
              }
              size={17}
              tintColor={
                rule.valid
                  ? colors.secondary
                  : colors.muted
              }
            />

            <Text
              style={[
                styles.ruleText,
                rule.valid && styles.validText,
              ]}>
              {rule.label}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 6,
  },

  title: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
  },

  strengthLabel: {
    fontSize: 12,
    fontWeight: '600',
  },

  progress: {
    flexDirection: 'row',
    gap: 5,
  },

  segment: {
    flex: 1,
    height: 5,
    borderRadius: 5,
  },

  rules: {
    gap: 8,
  },

  rule: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },

  ruleText: {
    color: colors.muted,
    fontSize: 13,
  },

  validText: {
    color: colors.secondary,
  },
});