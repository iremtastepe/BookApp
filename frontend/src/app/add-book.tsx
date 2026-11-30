import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { addBookToLibrary, PartialAddError, searchByIsbn, updateStatus } from '../api/books';
import { AddableStatus, BookResponse, ReadingStatus, readingStatusLabels, UserBookDto } from '../api/types';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { BookInfoCard } from '../components/BookInfoCard';
import { IsbnScanner } from '../components/IsbnScanner';
import { StatusChips } from '../components/StatusChips';
import { colors, fonts } from '../theme/colors';
import { cleanIsbn, validateIsbn } from '../utils/isbn';

// Başarı mesajının ekranda kalma süresi (ms), sonra Ana Sayfa'ya dönülür.
const SUCCESS_DISPLAY_MS = 1400;

function errorText(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.';
}

export default function AddBookScreen() {
  // Ana Sayfa'daki "ISBN Tara" kısayolu ekranı doğrudan tarama modunda açar (?scan=1).
  const { scan } = useLocalSearchParams<{ scan?: string }>();
  const [scanning, setScanning] = useState(scan === '1');

  // 1. adım: ISBN ile arama
  const [isbn, setIsbn] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  // 2. adım: bulunan kitabı doğrula, durumu seç, kitaplığa ekle
  const [book, setBook] = useState<BookResponse | null>(null);
  const [status, setStatus] = useState<AddableStatus>(ReadingStatus.NotStarted);
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');

  // Kitap kitaplığa eklendi ama istenen durum ayarlanamadıysa (iki çağrılı akışın ikinci adımı) doludur.
  // Bu durumda tekrar denemede kitap yeniden EKLENMEZ, yalnızca durum güncellenir.
  const [addedBook, setAddedBook] = useState<UserBookDto | null>(null);

  // Ekleme (veya durum güncelleme) başarılı olunca kısa bir süre gösterilen mesaj; sonra Ana Sayfa'ya dönülür.
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    if (successMessage === '') return;
    const timer = setTimeout(handleGoBack, SUCCESS_DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [successMessage]);

  function handleGoBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  function handleChangeIsbn(text: string) {
    setIsbn(text);
    setSearchError('');
  }

  // Elle yazılan veya kamerayla okunan ISBN ile arama (ikisi de aynı yolu kullanır).
  async function runSearch(value: string) {
    // Boş veya geçersiz ISBN için sunucuya gitmeden mesaj göster (istek hakkı harcanmaz).
    const problem = validateIsbn(value);
    if (problem !== null) {
      setSearchError(problem);
      return;
    }

    setSearchError('');
    setSearching(true);
    try {
      setBook(await searchByIsbn(cleanIsbn(value)));
      setStatus(ReadingStatus.NotStarted);
      setAddError('');
    } catch (e) {
      setSearchError(errorText(e));
    } finally {
      setSearching(false);
    }
  }

  function handleSearch() {
    void runSearch(isbn);
  }

  // Barkod okundu: ISBN alana yazılır ve arama otomatik başlar. Sonuç doğrulama kartında gösterilir;
  // kullanıcı "ISBN'yi değiştir" ile alana dönüp ISBN'yi düzeltebilir.
  function handleScanned(code: string) {
    setIsbn(code);
    setScanning(false);
    void runSearch(code);
  }

  // "ISBN'yi değiştir": aramaya geri dön, yazılan ISBN alanda kalır.
  function handleChangeBook() {
    setBook(null);
    setAddError('');
  }

  async function handleAdd() {
    if (book === null) return;

    setAddError('');
    setAdding(true);
    try {
      await addBookToLibrary(book.id, status);
      setSuccessMessage('Kitap kitaplığına eklendi'); // sonra Ana Sayfa'ya dönülür (liste kendiliğinden yenilenir)
    } catch (e) {
      if (e instanceof PartialAddError) {
        setAddedBook(e.userBook);
        setAddError(e.cause.message);
      } else {
        setAddError(errorText(e)); // örn. 409: kitap zaten kitaplıkta
      }
    } finally {
      setAdding(false);
    }
  }

  async function handleRetryStatus() {
    if (addedBook === null) return;

    setAddError('');
    setAdding(true);
    try {
      await updateStatus(addedBook.id, status);
      setSuccessMessage('Okuma durumu güncellendi');
    } catch (e) {
      setAddError(errorText(e));
    } finally {
      setAdding(false);
    }
  }

  if (scanning) {
    return <IsbnScanner onScanned={handleScanned} onClose={() => setScanning(false)} />;
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navigation}>
        <BackButton onPress={handleGoBack} />
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={styles.title}>Kitap Ekle</Text>

          {successMessage !== '' && book !== null ? (
            <View style={styles.success}>
              <SymbolView
                name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
                size={64}
                tintColor={colors.secondary}
              />
              <Text style={styles.successTitle}>{successMessage}</Text>
              <Text style={styles.successText}>
                {book.title} · {readingStatusLabels[status]}
              </Text>
            </View>
          ) : book === null ? (
            <>
              <Text style={styles.subtitle}>Kitabın ISBN numarasını yazarak bul.</Text>

              <View style={styles.form}>
                <AppInput
                  icon={{ ios: 'barcode', android: 'qr_code', web: 'qr_code' }}
                  placeholder="ISBN (10 veya 13 hane)"
                  value={isbn}
                  onChangeText={handleChangeIsbn}
                  onSubmitEditing={handleSearch}
                  returnKeyType="search"
                />

                {searchError !== '' && <Text style={styles.error}>{searchError}</Text>}

                <AppButton title="Ara" onPress={handleSearch} loading={searching} />

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>veya</Text>
                  <View style={styles.dividerLine} />
                </View>

                <Pressable
                  onPress={() => setScanning(true)}
                  disabled={searching}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.scanButton, (pressed || searching) && styles.pressed]}>
                  <SymbolView
                    name={{ ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }}
                    size={24}
                    tintColor={colors.primary}
                  />
                  <Text style={styles.scanButtonText}>Barkodu Tara</Text>
                </Pressable>
              </View>
            </>
          ) : (
            <>
              <Text style={styles.subtitle}>
                {addedBook === null ? 'Bu kitap mı? Bilgileri kontrol et.' : 'Okuma durumunu tekrar deneyebilirsin.'}
              </Text>

              <View style={styles.form}>
                <BookInfoCard book={book} />

                <View style={styles.statusBlock}>
                  <Text style={styles.label}>Okuma durumu</Text>
                  <StatusChips value={status} onChange={setStatus} disabled={adding} />
                </View>

                {addedBook !== null && (
                  <View style={styles.notice}>
                    <Text style={styles.noticeTitle}>
                      Kitap kitaplığınıza eklendi ancak okuma durumu güncellenemedi.
                    </Text>
                    <Text style={styles.noticeText}>
                      Kitap şu an &quot;{readingStatusLabels[addedBook.status]}&quot; durumunda. Seçtiğin durum (
                      {readingStatusLabels[status]}) kaydedilemedi. Tekrar deneyebilirsin; kitap yeniden eklenmez.
                    </Text>
                  </View>
                )}

                {addError !== '' && <Text style={styles.error}>{addError}</Text>}

                {addedBook === null ? (
                  <>
                    <AppButton title="Kitaplığıma Ekle" onPress={handleAdd} loading={adding} />
                    {!adding && (
                      <Text style={styles.link} onPress={handleChangeBook}>
                        ISBN&apos;yi değiştir
                      </Text>
                    )}
                  </>
                ) : (
                  <>
                    <AppButton title="Durumu Tekrar Dene" onPress={handleRetryStatus} loading={adding} />
                    {!adding && (
                      <Text style={styles.link} onPress={handleGoBack}>
                        Şimdilik böyle bırak
                      </Text>
                    )}
                  </>
                )}
              </View>
            </>
          )}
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
  title: { fontFamily: fonts.serif, fontSize: 32, color: colors.primary, textAlign: 'center' },
  subtitle: { fontSize: 15, color: colors.text, textAlign: 'center', marginTop: 8 },
  form: { gap: 14, marginTop: 28 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  scanButton: {
    height: 56,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  scanButtonText: { fontFamily: fonts.serif, fontSize: 20, color: colors.primary },
  pressed: { opacity: 0.8 },
  statusBlock: { gap: 8 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  error: { color: '#A75A5A', fontSize: 14, textAlign: 'center' },
  notice: {
    backgroundColor: colors.tint,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A75A5A',
    padding: 12,
    gap: 4,
  },
  noticeTitle: { fontFamily: fonts.bold, fontSize: 14, color: '#A75A5A' },
  success: { alignItems: 'center', gap: 10, marginTop: 56 },
  successTitle: { fontFamily: fonts.serif, fontSize: 24, color: colors.secondary, textAlign: 'center' },
  successText: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted, textAlign: 'center' },
  noticeText: { fontFamily: fonts.sans, fontSize: 13, color: colors.text, lineHeight: 19 },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 15,
  },
});
