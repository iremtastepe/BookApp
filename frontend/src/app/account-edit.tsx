// Profil > Hesap: kullanici adi, e-posta veya sifre degistirme. Hangisi oldugu ?mode= ile gelir.
// Basarida Profil'e doner; kullanici adi/e-posta degisince yeni oturum kaydedilir.

import { router, useLocalSearchParams } from 'expo-router';
import { SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { changeEmail, changePassword, changeUsername } from '../api/account';
import { ApiError } from '../api/ApiError';
import { useAuth } from '../auth/AuthContext';
import { usernameProblem } from '../auth/username';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { PasswordStrength } from '../components/PasswordStrength';
import { colors, fonts } from '../theme/colors';
import { palette, titleSizes } from '../theme/tokens';

type Mode = 'username' | 'email' | 'password';
type Icon = SymbolViewProps['name'];

const copy: Record<Mode, { title: string; subtitle: string }> = {
  username: { title: 'Kullanıcı Adı', subtitle: 'Profilinde ve karşılama ekranında bu ad görünür.' },
  email: { title: 'E-posta', subtitle: 'Giriş yaparken bu adresi kullanırsın.' },
  password: { title: 'Şifre', subtitle: 'Hesabını korumak için güçlü bir şifre seç.' },
};

const icons = {
  person: { ios: 'person', android: 'person', web: 'person' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
} satisfies Record<string, Icon>;

const toMode = (value: string | undefined): Mode => (value === 'email' || value === 'password' ? value : 'username');

export default function AccountEditScreen() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const mode = toMode(params.mode);
  const { user, updateSession } = useAuth();

  const [username, setUsername] = useState(user?.username ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));

  // Gondermeden once yakalanabilen hatalar; yoksa null.
  function localProblem(): string | null {
    if (mode === 'username') {
      const name = username.trim();
      if (name === user?.username) return 'Bu zaten şu anki kullanıcı adın.';
      return usernameProblem(name);
    }
    if (mode === 'email') {
      const value = email.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Geçerli bir e-posta adresi gir.';
      if (value.toLocaleLowerCase('tr-TR') === user?.email.toLocaleLowerCase('tr-TR')) return 'Bu zaten şu anki e-posta adresin.';
      if (!current) return 'Değişikliği onaylamak için şifreni gir.';
      return null;
    }
    if (!current) return 'Mevcut şifreni gir.';
    if (next.length < 6) return 'Yeni şifre en az 6 karakter olmalı.';
    if (next === current) return 'Yeni şifren mevcut şifrenden farklı olmalı.';
    if (next !== confirm) return 'Yeni şifreler eşleşmiyor.';
    return null;
  }

  async function save() {
    const problem = localProblem();
    if (problem) {
      setError(problem);
      return;
    }

    setError('');
    setSaving(true);
    try {
      if (mode === 'username') await updateSession(await changeUsername(username.trim()));
      else if (mode === 'email') await updateSession(await changeEmail(email.trim(), current));
      else await updateSession(await changePassword(current, next, confirm));
      goBack();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
      setSaving(false);
    }
  }

  const { title, subtitle } = copy[mode];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <BackButton onPress={goBack} />
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            {title}
          </Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          {mode === 'username' ? (
            <Field label="Yeni kullanıcı adı" hint="3–30 karakter; harf, rakam ve - . _ kullanabilirsin. Boşluk olmaz.">
              <AppInput icon={icons.person} value={username} onChangeText={setUsername} placeholder="Kullanıcı adı" maxLength={30} autoFocus />
            </Field>
          ) : null}

          {mode === 'email' ? (
            <>
              <Field label="Yeni e-posta">
                <AppInput icon={icons.mail} value={email} onChangeText={setEmail} placeholder="E-posta" keyboardType="email-address" autoFocus />
              </Field>
              <Field label="Mevcut şifren" hint="Giriş bilgin değişeceği için şifreni soruyoruz.">
                <AppInput icon={icons.lock} value={current} onChangeText={setCurrent} placeholder="Şifre" isPassword />
              </Field>
            </>
          ) : null}

          {mode === 'password' ? (
            <>
              <Field label="Mevcut şifren">
                <AppInput icon={icons.lock} value={current} onChangeText={setCurrent} placeholder="Mevcut şifre" isPassword autoFocus />
              </Field>
              <Field label="Yeni şifre">
                <AppInput icon={icons.lock} value={next} onChangeText={setNext} placeholder="Yeni şifre" isPassword />
                <PasswordStrength password={next} />
              </Field>
              <Field label="Yeni şifre (tekrar)">
                <AppInput icon={icons.lock} value={confirm} onChangeText={setConfirm} placeholder="Yeni şifre (tekrar)" isPassword />
              </Field>
            </>
          ) : null}

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <AppButton title="Kaydet" onPress={() => void save()} loading={saving} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 8 },
  headerText: { flex: 1 },
  title: { ...titleSizes.screenTitle, color: colors.primary },
  subtitle: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },
  content: { padding: 20, gap: 18 },
  field: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  error: { fontFamily: fonts.sans, fontSize: 14, color: palette.danger },
});
