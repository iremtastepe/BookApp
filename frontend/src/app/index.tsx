
import { useState } from 'react';
import { router } from 'expo-router';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BrandHeader } from '../components/BrandHeader';
import { colors, fonts } from '../theme/colors';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          <BrandHeader />

          <Text style={styles.title}>
            Tekrar hoş geldin
          </Text>

          <Text style={styles.subtitle}>
            Kitap yolculuğuna kaldığın yerden devam et.
          </Text>

          <View style={styles.form}>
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

          <AppButton
  title="Giriş Yap"
  onPress={() => router.replace('/home')}
/>
          </View>

          <Text style={styles.footer}>
            Hesabın yok mu?{' '}
            <Text
              style={styles.link}
              onPress={() => router.push('/register')}
            >
              Kayıt ol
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

  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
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
    gap: 16,
    marginTop: 32,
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
