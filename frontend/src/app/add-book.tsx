import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { resolveBookId, searchOnline } from '../api/books';
import { BookSearchResult } from '../api/types';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { BookResultCard } from '../components/BookResultCard';
import { ManualAddCard } from '../components/ManualAddCard';
import { useIsbnLookup } from '../hooks/useIsbnLookup';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';
import { cleanIsbn, looksLikeIsbn } from '../utils/isbn';

// Arama metni için en az karakter sayısı (backend de en az 2 ister).
const MIN_QUERY_LENGTH = 2;

type Phase = 'idle' | 'loading' | 'done' | 'error';

function messageOf(e: unknown): string {
  return e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.';
}

// Kitap Ekle: kitap adı, yazar veya ISBN ile TEK arama alanı. Sonuçlar kart listesi olarak gelir; bir kitap
// seçilince ortak kitap detay ekranına (book-details) geçilir. (Kamera / barkod taraması burada yoktur;
// o akış Ana Sayfa'daki "ISBN Tara" girişinde, ayrı bir ekrandadır.)
//
// Arama metni ISBN gibi görünüyorsa (10 veya 13 hane) doğrudan ISBN yoluyla kitaba gidilir; aksi halde
// GET /api/Books/search-online ile başlık/yazar araması yapılır ve sonuçlar listelenir.
export default function AddBookScreen() {
  const [query, setQuery] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [results, setResults] = useState<BookSearchResult[]>([]);
  const [searchedFor, setSearchedFor] = useState('');
  const [externalUnavailable, setExternalUnavailable] = useState(false);
  const [message, setMessage] = useState('');

  // Sonuçtan bir kitap seçilince: o kitabın ISBN'i (kataloğa alınırken gösterge) ve olası hata.
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState('');

  const isbnLookup = useIsbnLookup();
  const latestSearch = useRef(0); // üst üste aramalarda yalnızca sonuncunun sonucu kullanılır

  // Seri ekleme: kitap eklendikten sonra "Başka Kitap Ekle" bu ekrana yeni bir `fresh` değeriyle döner;
  // bu durumda arama temiz bir sayfaya sıfırlanır (eklenen kitap sonuç listesinde kalmaz).
  const { fresh } = useLocalSearchParams<{ fresh?: string }>();
  const { setError: setIsbnError } = isbnLookup;
  const [seenFresh, setSeenFresh] = useState(fresh);
  if (fresh !== seenFresh) {
    // Yeni `fresh` değeri: aramayı sıfırla (render sırasında kendi state'ini güncellemek React'in önerdiği kalıptır).
    setSeenFresh(fresh);
    setQuery('');
    setPhase('idle');
    setResults([]);
    setSearchedFor('');
    setMessage('');
    setOpenError('');
    setOpening(null);
    setIsbnError('');
  }
  useEffect(() => {
    latestSearch.current += 1; // uçuştaki eski aramanın sonucu yok sayılır
  }, [fresh]);

  const busy = phase === 'loading' || isbnLookup.searching || opening !== null;

  function handleGoBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  function handleChange(text: string) {
    setQuery(text);
    setMessage('');
    setOpenError('');
    isbnLookup.setError('');
  }

  async function handleSearch() {
    Keyboard.dismiss();
    setMessage('');
    setOpenError('');
    isbnLookup.setError('');

    const text = query.trim();
    if (text.length < MIN_QUERY_LENGTH) {
      setMessage(text === '' ? 'Kitap adı, yazar veya ISBN yaz.' : `En az ${MIN_QUERY_LENGTH} karakter yaz.`);
      return;
    }

    // ISBN gibi görünüyorsa doğrudan kitaba git (geçersizse kontrol hanesi mesajı gösterilir).
    if (looksLikeIsbn(text)) {
      setPhase('idle');
      setResults([]);
      void isbnLookup.lookup(text);
      return;
    }

    const requestId = ++latestSearch.current;
    setPhase('loading');
    setResults([]);
    try {
      const response = await searchOnline(text);
      if (requestId !== latestSearch.current) return;
      setResults(response.items);
      setExternalUnavailable(response.externalUnavailable);
      setSearchedFor(text);
      setPhase('done');
    } catch (e) {
      if (requestId !== latestSearch.current) return;
      setMessage(messageOf(e));
      setPhase('error');
    }
  }

  async function handleOpen(book: BookSearchResult) {
    if (busy) return;

    Keyboard.dismiss();
    setOpenError('');
    setOpening(book.isbn);
    try {
      // Kitap katalogda değilse ISBN ile kataloğa alınır (yalnızca kullanıcı seçtiğinde kayıt oluşur).
      const bookId = await resolveBookId(book);
      router.push({ pathname: '/book-details', params: { bookId: String(bookId) } });
    } catch (e) {
      setOpenError(messageOf(e));
    } finally {
      setOpening(null);
    }
  }

  // Buton üstündeki kısa uyarı. Arama hatasında mesaj zaten aşağıdaki "Arama yapılamadı" kutusunda yazdığı için
  // burada tekrarlanmaz.
  // ISBN kayıtlarda yoksa hata yerine "adıyla ara" yönlendirmesi gösterilir.
  const inlineError = (phase === 'error' ? '' : message) || (isbnLookup.notFound ? '' : isbnLookup.error);

  // Kitap hiçbir kaynakta yoksa (çok yeni baskılar) bilgileri kullanıcı yazar (Manuel Ekle).
  function addManually(prefill: { isbn?: string; title?: string }) {
    Keyboard.dismiss();
    router.push({ pathname: '/manual-book', params: prefill });
  }

  function searchByTitleInstead() {
    setQuery('');
    isbnLookup.setError('');
    setPhase('idle');
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navigation}>
        <BackButton onPress={handleGoBack} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Kitap Ekle</Text>
        <Text style={styles.subtitle}>Kitap adı, yazar veya ISBN ile ara.</Text>

        <View style={styles.form}>
          <AppInput
            icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            placeholder="Kitap adı, yazar veya ISBN"
            value={query}
            onChangeText={handleChange}
            onSubmitEditing={() => void handleSearch()}
            returnKeyType="search"
            autoCorrect={false}
          />

          {inlineError !== '' && <Text style={styles.error}>{inlineError}</Text>}

          <AppButton title="Ara" onPress={() => void handleSearch()} loading={phase === 'loading' || isbnLookup.searching} />

          <View style={styles.divider}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>veya</Text>
            <View style={styles.dividerLine} />
          </View>

          {/* Yazılan metin ISBN ise ISBN alanına, değilse kitap adına önceden doldurulur. */}
          <ManualAddCard
            disabled={busy}
            onPress={() =>
              addManually(
                query.trim() === '' ? {} : looksLikeIsbn(query) ? { isbn: cleanIsbn(query) } : { title: query.trim() },
              )
            }
          />
        </View>

        {isbnLookup.notFound && (
          <View style={styles.statusBox}>
            <Text style={styles.statusTitle}>Bu ISBN kayıtlarda yok</Text>
            <Text style={styles.statusText}>
              Bazı baskılar ISBN ile bulunamıyor. Kitabın adını veya yazarını yazıp ara; aynı kitabın kayıtlı bir
              baskısını seçebilirsin.
            </Text>
            <Text style={styles.link} onPress={searchByTitleInstead} accessibilityRole="button">
              Adıyla ara
            </Text>
            <Text style={styles.statusText}>Hiçbir yerde bulamıyorsan kitabı kendin ekleyebilirsin.</Text>
            <View style={styles.manualButton}>
              <AppButton title="Manuel Ekle" onPress={() => addManually({ isbn: cleanIsbn(query) })} />
            </View>
          </View>
        )}

        {/* ---- Sonuçlar ---- */}

        {phase === 'idle' && inlineError === '' && !isbnLookup.searching && !isbnLookup.notFound && (
          <View style={styles.hint}>
            <SymbolView
              name={{ ios: 'books.vertical', android: 'library_books', web: 'library_books' }}
              size={36}
              tintColor={colors.muted}
            />
            <Text style={styles.hintTitle}>Hangi kitabı ekliyorsun?</Text>
            <Text style={styles.hintText}>
              Kitabın adını, yazarını veya ISBN numarasını yaz. Sonuçlardan kitabı seçip kitaplığına ekleyebilirsin.
            </Text>
          </View>
        )}

        {phase === 'loading' && (
          <View style={styles.statusBox}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.statusText}>Kitaplar aranıyor…</Text>
          </View>
        )}

        {phase === 'error' && (
          <View style={styles.statusBox}>
            <Text style={styles.statusTitle}>Arama yapılamadı</Text>
            <Text style={styles.statusText}>{message}</Text>
            <Text style={styles.link} onPress={() => void handleSearch()} accessibilityRole="button">
              Tekrar dene
            </Text>
          </View>
        )}

        {phase === 'done' && results.length === 0 && (
          <View style={styles.statusBox}>
            <Text style={styles.statusTitle}>Sonuç bulunamadı</Text>
            <Text style={styles.statusText}>
              &quot;{searchedFor}&quot; için kitap bulunamadı. Yazımı kontrol edebilir veya ISBN ile aramayı deneyebilirsin.
            </Text>
            <View style={styles.manualButton}>
              <AppButton title="Manuel Ekle" onPress={() => addManually({ title: searchedFor })} />
            </View>
          </View>
        )}

        {phase === 'done' && results.length > 0 && (
          <View style={styles.results}>
            <Text style={styles.resultCount}>{results.length} sonuç</Text>

            {externalUnavailable && (
              <Text style={styles.note}>
                Çevrimiçi kitap araması şu an kullanılamıyor; yalnızca uygulamadaki kitaplar gösteriliyor.
              </Text>
            )}

            {results.map((book) => (
              <BookResultCard
                key={book.isbn}
                book={book}
                loading={opening === book.isbn}
                disabled={busy}
                onPress={() => void handleOpen(book)}
              />
            ))}

            {openError !== '' && <Text style={styles.error}>{openError}</Text>}

          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  navigation: { paddingHorizontal: 24, paddingTop: 4 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 24, paddingBottom: 32 },
  title: { ...titleSizes.screenTitle, color: colors.primary, textAlign: 'center' },
  subtitle: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, textAlign: 'center', marginTop: 8 },
  form: { gap: 14, marginTop: 28 },
  error: { fontFamily: fonts.sans, color: '#A75A5A', fontSize: 14, textAlign: 'center' },
  hint: { alignItems: 'center', gap: 8, marginTop: 40, paddingHorizontal: 12 },
  hintTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.primary, textAlign: 'center' },
  hintText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  statusBox: { alignItems: 'center', gap: 8, marginTop: 40, paddingHorizontal: 12 },
  statusTitle: { fontFamily: fonts.serif, fontSize: 22, color: colors.primary, textAlign: 'center' },
  statusText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 15,
    marginTop: 4,
  },
  results: { marginTop: 24, gap: 12 },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  dividerLine: { flex: 1, height: 1, backgroundColor: colors.border },
  dividerText: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  manualButton: { alignSelf: 'stretch', marginTop: 8 },
  resultCount: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted },
  note: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    backgroundColor: colors.tint,
    borderRadius: 12,
    padding: 12,
  },
});
