// Profil > Hesabımı kalıcı olarak sil. Neyin silinecegini anlatir; sifre ve "geri alinamaz" onayi ister,
// son bir onay penceresinden sonra hesabi siler ve oturumu kapatir (giris ekranina donulur).

import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { deleteAccount } from '../api/account';
import { ApiError } from '../api/ApiError';
import { fetchOverview } from '../api/home';
import { useAuth } from '../auth/AuthContext';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { Confirmation, ConfirmDialog } from '../components/book/ConfirmDialog';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { palette, titleSizes } from '../theme/tokens';

export default function DeleteAccountScreen() {
  const { signOut } = useAuth();
  const overview = useLoad(fetchOverview);
  const [password, setPassword] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/profile'));
  const total = overview.data?.totalBooks;
  const ready = password.length > 0 && understood && !deleting;

  const lost = [
    total !== undefined ? `Kitaplığındaki ${total} kitap (arşivdekiler dahil)` : 'Kitaplığındaki tüm kitaplar (arşivdekiler dahil)',
    'Okuma durumların, puanların, yorumların ve notların',
    'Okuma hedeflerin ve istatistiklerin',
    'Yüklediğin kapak fotoğrafları',
  ];

  async function remove() {
    setError('');
    setDeleting(true);
    try {
      await deleteAccount(password);
      // Oturum kapaninca korumali rota giris ekranina doner.
      await signOut();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
      setDeleting(false);
    }
  }

  function askFinal() {
    if (!ready) return;
    setConfirmation({
      title: 'Hesabın silinsin mi?',
      lines: ['Bu işlem geri alınamaz.', 'Tüm kitapların ve okuma geçmişin kalıcı olarak silinir.'],
      confirmLabel: 'Kalıcı Olarak Sil',
      onConfirm: () => void remove(),
    });
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.header}>
        <BackButton onPress={goBack} />
        <View style={styles.headerText}>
          <Text style={styles.title} accessibilityRole="header">
            Hesabı Sil
          </Text>
          <Text style={styles.subtitle}>Bu işlem geri alınamaz.</Text>
        </View>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.warning}>
            <View style={styles.warningHeader}>
              <SymbolView
                name={{ ios: 'exclamationmark.triangle', android: 'warning', web: 'warning' }}
                size={22}
                tintColor={palette.danger}
              />
              <Text style={styles.warningTitle}>Kalıcı olarak silinecekler</Text>
            </View>
            {lost.map((line) => (
              <Text key={line} style={styles.line}>
                • {line}
              </Text>
            ))}
            <Text style={styles.note}>
              Kataloğa eklediğin kitaplar başka okurların kitaplıklarında da bulunabildiği için silinmez; yalnızca seninle
              bağlantıları kaldırılır.
            </Text>
          </View>

          <Text style={styles.tip}>Sadece ara vermek istiyorsan hesabını silmek yerine çıkış yapabilirsin.</Text>

          <View style={styles.field}>
            <Text style={styles.label}>Onaylamak için şifreni gir</Text>
            <AppInput
              icon={{ ios: 'lock', android: 'lock', web: 'lock' }}
              value={password}
              onChangeText={setPassword}
              placeholder="Şifre"
              isPassword
            />
          </View>

          <Pressable
            onPress={() => setUnderstood(!understood)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: understood }}
            style={styles.check}>
            <View style={[styles.box, understood && styles.boxChecked]}>
              {understood ? <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={14} tintColor={colors.surface} /> : null}
            </View>
            <Text style={styles.checkText}>Hesabımın ve tüm verilerimin kalıcı olarak silineceğini, bunun geri alınamayacağını anlıyorum.</Text>
          </Pressable>

          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          <Pressable
            onPress={askFinal}
            disabled={!ready}
            accessibilityRole="button"
            accessibilityState={{ disabled: !ready, busy: deleting }}
            style={({ pressed }) => [styles.danger, !ready && styles.dangerDisabled, pressed && styles.pressed]}>
            <Text style={styles.dangerText}>{deleting ? 'Siliniyor…' : 'Hesabımı Kalıcı Olarak Sil'}</Text>
          </Pressable>

          <Pressable onPress={goBack} accessibilityRole="button" hitSlop={8} style={styles.cancel}>
            <Text style={styles.cancelText}>Vazgeç</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  pressed: { opacity: 0.8 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 8 },
  headerText: { flex: 1 },
  title: { ...titleSizes.screenTitle, color: colors.primary },
  subtitle: { fontFamily: fonts.italic, fontSize: 13, color: palette.danger },
  content: { padding: 20, gap: 18 },

  warning: { gap: 8, padding: 16, borderRadius: 18, backgroundColor: '#F6E6E1', borderWidth: 1, borderColor: '#E8C9C0' },
  warningHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 2 },
  warningTitle: { fontFamily: fonts.serifBold, fontSize: 21, color: palette.danger },
  line: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.text },
  note: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted, marginTop: 4 },
  tip: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },

  field: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  check: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  box: {
    width: 22,
    height: 22,
    marginTop: 1,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  boxChecked: { backgroundColor: palette.danger, borderColor: palette.danger },
  checkText: { flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 20, color: colors.text },
  error: { fontFamily: fonts.sans, fontSize: 14, color: palette.danger },

  danger: { height: 56, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.danger },
  dangerDisabled: { opacity: 0.4 },
  dangerText: { fontFamily: fonts.serif, fontSize: 21, color: colors.surface },
  cancel: { alignSelf: 'center', paddingVertical: 4 },
  cancelText: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
});
