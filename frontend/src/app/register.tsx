import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { useAuth } from '../auth/AuthContext';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BrandHeader } from '../components/BrandHeader';
import { BackButton } from '../components/BackButton';
import { PasswordStrength } from '../components/PasswordStrength';
import { colors, fonts } from '../theme/colors';

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const passwordsMatch =
    password.length > 0 && password === confirmPassword;

  function handleGoBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/');
    }
  }

  async function handleRegister() {
    if (
      !username.trim() ||
      !email.trim() ||
      !password ||
      !confirmPassword
    ) {
      Alert.alert(
        'Eksik bilgi',
        'Lütfen tüm alanları doldur.'
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(
        'Şifreler farklı',
        'İki şifre aynı olmalı.'
      );
      return;
    }

    if (!accepted) {
      Alert.alert(
        'Onay gerekli',
        'Devam etmek için koşulları kabul etmelisin.'
      );
      return;
    }

    // Backend (ASP.NET Identity) kuralları: en az 3 karakter; yalnızca
    // İngilizce harf, rakam ve - . _ @ + karakterleri (Türkçe harf ve boşluk kabul edilmez).
    const name = username.trim();
    if (name.length < 3 || !/^[A-Za-z0-9\-._@+]+$/.test(name)) {
      Alert.alert(
        'Geçersiz kullanıcı adı',
        'Kullanıcı adı en az 3 karakter olmalı; yalnızca İngilizce harf, rakam ve - . _ @ + karakterlerini içerebilir (boşluk ve Türkçe harf olmaz).'
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert('Şifre çok kısa', 'Şifre en az 6 karakter olmalı.');
      return;
    }

    setError('');
    setLoading(true);
    try {
      // Başarılı kayıtta oturum açılır ve ekran otomatik olarak Ana Sayfa'ya geçer.
      await signUp({
        username: name,
        email: email.trim(),
        password,
        confirmPassword,
      });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>

      <View style={styles.navigation}>
        <BackButton onPress={handleGoBack} />
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={
          Platform.OS === 'ios' ? 'padding' : undefined
        }>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>

          <BrandHeader />

          <Text style={styles.title}>
            Aramıza katıl
          </Text>

          <Text style={styles.subtitle}>
            Kendi kitap evrenini oluşturmaya başla.
          </Text>

          <View style={styles.form}>

            <AppInput
              icon={{
                ios: 'person',
                android: 'person',
                web: 'person',
              }}
              placeholder="Kullanıcı Adı"
              autoCapitalize="none"
              value={username}
              onChangeText={setUsername}
            />

            <AppInput
              icon={{
                ios: 'envelope',
                android: 'mail',
                web: 'mail',
              }}
              placeholder="E-posta"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />

            <AppInput
              icon={{
                ios: 'lock',
                android: 'lock',
                web: 'lock',
              }}
              placeholder="Şifre"
              isPassword
              value={password}
              onChangeText={setPassword}
            />

            <PasswordStrength password={password} />

            <AppInput
              icon={{
                ios: 'lock',
                android: 'lock',
                web: 'lock',
              }}
              placeholder="Şifre Tekrar"
              isPassword
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            {confirmPassword.length > 0 && (
              <View style={styles.passwordMatch}>
                <SymbolView
                  name={
                    passwordsMatch
                      ? {
                          ios: 'checkmark.circle.fill',
                          android: 'check_circle',
                          web: 'check_circle',
                        }
                      : {
                          ios: 'xmark.circle',
                          android: 'cancel',
                          web: 'cancel',
                        }
                  }
                  size={17}
                  tintColor={
                    passwordsMatch
                      ? colors.secondary
                      : '#A75A5A'
                  }
                />

                <Text
                  style={[
                    styles.passwordMatchText,
                    {
                      color: passwordsMatch
                        ? colors.secondary
                        : '#A75A5A',
                    },
                  ]}>
                  {passwordsMatch
                    ? 'Şifreler eşleşiyor.'
                    : 'Şifreler eşleşmiyor.'}
                </Text>
              </View>
            )}

            <Pressable
              style={styles.terms}
              onPress={() => setAccepted((previous) => !previous)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: accepted }}>

              <View
                style={[
                  styles.checkbox,
                  accepted && styles.checked,
                ]}>

                {accepted && (
                  <SymbolView
                    name={{
                      ios: 'checkmark',
                      android: 'check',
                      web: 'check',
                    }}
                    size={16}
                    tintColor={colors.surface}
                  />
                )}

              </View>

              <Text style={styles.termsText}>
                Kullanım koşullarını ve gizlilik politikasını
                kabul ediyorum.
              </Text>

            </Pressable>

            {error !== '' && <Text style={styles.error}>{error}</Text>}

            <AppButton
              title="Kayıt Ol"
              onPress={handleRegister}
              loading={loading}
            />

          </View>

          <Text style={styles.footer}>
            Zaten hesabın var mı?{' '}

            <Text
              style={styles.link}
              onPress={handleGoBack}>
              Giriş yap
            </Text>

          </Text>

        </ScrollView>

      </KeyboardAvoidingView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },

  flex: {
    flex: 1,
  },

  navigation: {
    paddingHorizontal: 24,
    paddingTop: 4,
  },

  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    paddingBottom: 24,
  },

  title: {
    fontFamily: fonts.serif,
    fontSize: 32,
    color: colors.primary,
    textAlign: 'center',
  },

  subtitle: {
    fontSize: 15,
    color: colors.text,
    textAlign: 'center',
    marginTop: 8,
  },

  form: {
    gap: 14,
    marginTop: 28,
  },

  passwordMatch: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },

  passwordMatchText: {
    fontSize: 13,
  },

  terms: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 4,
  },

  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.secondary,
    alignItems: 'center',
    justifyContent: 'center',
  },

  checked: {
    backgroundColor: colors.secondary,
  },

  termsText: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },

  error: {
    color: '#A75A5A',
    fontSize: 14,
    textAlign: 'center',
  },

  footer: {
    textAlign: 'center',
    marginTop: 28,
    fontSize: 15,
    color: colors.text,
  },

  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
});