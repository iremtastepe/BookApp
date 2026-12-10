import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { IsbnScanner } from '../components/IsbnScanner';
import { useIsbnLookup } from '../hooks/useIsbnLookup';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';
import { cleanIsbn } from '../utils/isbn';

// camera: kamera açık | manual: kamerasız elle ISBN girişi | lookup: okunan ISBN ile kitap aranıyor / bulunamadı
type View_ = 'camera' | 'manual' | 'lookup';

// ISBN Tara: Ana Sayfa'daki ayrı giriş. Yalnızca kamera / barkod tarama akışı (+ taramadan elle ISBN girişine geçiş).
// Kitap bulununca Kitap Ekle ile aynı ortak detay ekranına (book-details) geçilir.
export default function ScanIsbnScreen() {
  const { searching, error, notFound, setError, lookup } = useIsbnLookup();
  const [view, setView] = useState<View_>('camera');
  const [isbn, setIsbn] = useState('');

  // Kamera yalnızca ekran odaktayken açık kalır (aynı anda tek kamera önizlemesi olabilir). Detay ekranından
  // geri dönülünce tarayıcı yeniden oluşturulur, böylece yeni bir barkod okutulabilir.
  const [focused, setFocused] = useState(false);
  const [session, setSession] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      setSession((n) => n + 1);
      setView((current) => (current === 'lookup' ? 'camera' : current));
      setError('');
      return () => setFocused(false);
    }, [setError]),
  );

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  function handleScanned(code: string) {
    setIsbn(code);
    setView('lookup');
    void lookup(code);
  }

  function backToCamera() {
    setError('');
    setSession((n) => n + 1);
    setView('camera');
  }

  function toManual() {
    setError('');
    setView('manual');
  }

  // ---- Kamera ----
  if (view === 'camera') {
    return focused ? <IsbnScanner key={session} onScanned={handleScanned} onClose={goBack} onManual={toManual} /> : null;
  }

  // ---- Okunan ISBN ile arama (başarılı olursa detay ekranı açılır) ----
  if (view === 'lookup') {
    const failed = !searching && error !== '';

    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.navigation}>
          <BackButton onPress={goBack} />
        </View>

        <View style={styles.center}>
          {failed ? (
            <>
              <Text style={styles.centerTitle}>Kitap bulunamadı</Text>
              <Text style={styles.centerIsbn}>ISBN {isbn}</Text>
              <Text style={styles.centerText}>
                {notFound ? 'Bu baskı ISBN ile kayıtlarda yok. Kitabın adıyla aranınca çoğu zaman bulunur.' : error}
              </Text>
              <View style={styles.actions}>
                {notFound ? (
                  <>
                    <AppButton
                      title="Adıyla Ara"
                      onPress={() => router.replace({ pathname: '/add-book', params: { fresh: String(Date.now()) } })}
                    />
                    <AppButton
                      title="Manuel Ekle"
                      onPress={() => router.replace({ pathname: '/manual-book', params: { isbn } })}
                    />
                    <Text style={styles.link} onPress={backToCamera} accessibilityRole="button">
                      Tekrar tara
                    </Text>
                  </>
                ) : (
                  <AppButton title="Tekrar Tara" onPress={backToCamera} />
                )}
                <Text style={styles.link} onPress={toManual} accessibilityRole="button">
                  ISBN&apos;yi elle gir
                </Text>
              </View>
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} />
              <Text style={styles.centerText}>Kitap aranıyor…</Text>
              <Text style={styles.centerIsbn}>ISBN {isbn}</Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // ---- Elle ISBN girişi ----
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navigation}>
        <BackButton onPress={goBack} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>ISBN Gir</Text>
          <Text style={styles.subtitle}>Barkod yerine ISBN numarasını elle yazabilirsin.</Text>

          <View style={styles.form}>
            <AppInput
              icon={{ ios: 'barcode', android: 'qr_code', web: 'qr_code' }}
              placeholder="ISBN (10 veya 13 hane)"
              value={isbn}
              onChangeText={(text) => {
                setIsbn(text);
                setError('');
              }}
              onSubmitEditing={() => void lookup(isbn)}
              returnKeyType="search"
            />

            {error !== '' && <Text style={styles.error}>{error}</Text>}
            {notFound && (
              <AppButton
                title="Manuel Ekle"
                onPress={() => router.replace({ pathname: '/manual-book', params: { isbn: cleanIsbn(isbn) } })}
              />
            )}

            <AppButton title="Ara" onPress={() => void lookup(isbn)} loading={searching} />

            <Text style={styles.link} onPress={backToCamera} accessibilityRole="button">
              Kamerayla tara
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  navigation: { paddingHorizontal: 24, paddingTop: 4 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 24 },
  title: { ...titleSizes.screenTitle, color: colors.primary, textAlign: 'center' },
  subtitle: { fontSize: 15, color: colors.text, textAlign: 'center', marginTop: 8 },
  form: { gap: 14, marginTop: 28 },
  error: { color: '#A75A5A', fontSize: 14, textAlign: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerTitle: { fontFamily: fonts.serif, fontSize: 27, color: colors.primary, textAlign: 'center' },
  centerText: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
  centerIsbn: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textAlign: 'center' },
  actions: { alignSelf: 'stretch', gap: 18, marginTop: 16 },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 15,
  },
});
