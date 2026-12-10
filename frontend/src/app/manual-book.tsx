import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { ReactNode, useRef, useState } from 'react';
import { Alert, Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { createBook, searchByIsbn } from '../api/books';
import { CreateBookRequest } from '../api/types';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { BookCover } from '../components/BookCover';
import { GenreSelect } from '../components/GenreSelect';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';
import { CoverPhoto, pickCoverPhoto, setAddCover } from '../utils/coverPhoto';
import { cleanIsbn, validateIsbn } from '../utils/isbn';

// Backend sinirlari (CreateBookRequest).
const MAX_TITLE = 300;
const MAX_AUTHOR = 200;
const MAX_PAGES = 10000;

type Form = { title: string; author: string; pages: string; year: string; isbn: string };

// Girilen bilgiler gecerliyse istek govdesi, degilse kullaniciya mesaj.
function buildCreateRequest(form: Form, now: Date = new Date()): CreateBookRequest | string {
  const title = form.title.trim();
  const author = form.author.trim();
  if (title === '') return 'Kitabın adını yaz.';
  if (title.length > MAX_TITLE) return `Kitap adı en fazla ${MAX_TITLE} karakter olabilir.`;
  if (author === '') return 'Yazarın adını yaz.';
  if (author.length > MAX_AUTHOR) return `Yazar adı en fazla ${MAX_AUTHOR} karakter olabilir.`;

  const request: CreateBookRequest = { title, author };

  const pages = form.pages.trim();
  if (pages !== '') {
    const value = Number(pages);
    if (!/^\d+$/.test(pages) || value < 1 || value > MAX_PAGES) return `Sayfa sayısı 1 ile ${MAX_PAGES} arasında olmalı.`;
    request.pageCount = value;
  }

  const year = form.year.trim();
  if (year !== '') {
    const value = Number(year);
    const latest = now.getFullYear() + 1; // yakinda cikacak baskilar
    if (!/^\d{4}$/.test(year) || value < 1000 || value > latest) return `Yayın yılı 1000 ile ${latest} arasında olmalı.`;
    request.publishedYear = value;
  }

  const isbn = form.isbn.trim();
  if (isbn !== '') {
    const problem = validateIsbn(isbn);
    if (problem !== null) return problem;
    request.isbn = cleanIsbn(isbn);
  }

  return request;
}

// Manuel kitap ekleme: kitap hiçbir kaynakta yoksa (çok yeni baskılar) kullanıcı bilgileri kendisi yazar.
// Kitap ortak kataloğa eklenir, ardından mevcut "Kitabı Ekle" ekranında (book-details) durumu seçilip
// kitaplığa eklenir. Seçilen kapak fotoğrafı kitap kitaplığa eklenince yüklenir (yalnızca bu kullanıcıda görünür).
// /manual-book?isbn=<bulunamayan ISBN>&title=<aranan metin>
export default function ManualBookScreen() {
  const params = useLocalSearchParams<{ isbn?: string; title?: string }>();
  const [form, setForm] = useState<Form>({
    title: params.title ?? '',
    author: '',
    pages: '',
    year: '',
    isbn: params.isbn ?? '',
  });
  const [photo, setPhoto] = useState<CoverPhoto | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const busy = useRef(false); // hızlı çift dokunuşta ikinci kayıt olmasın

  function change(field: keyof Form) {
    return (text: string) => {
      setForm((current) => ({ ...current, [field]: text }));
      setError('');
    };
  }

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  async function pick(source: 'camera' | 'library') {
    const picked = await pickCoverPhoto(source);
    if (picked === null) return;
    if ('error' in picked) {
      setError(picked.error);
      return;
    }
    setPhoto(picked.photo);
    setError('');
  }

  function choosePhoto() {
    Keyboard.dismiss();
    Alert.alert('Kapak fotoğrafı', 'Kitabın kapağını çek veya galeriden seç. Fotoğraf yalnızca senin kitaplığında görünür.', [
      { text: 'Fotoğraf çek', onPress: () => void pick('camera') },
      { text: 'Galeriden seç', onPress: () => void pick('library') },
      ...(photo !== null ? [{ text: 'Fotoğrafı kaldır', style: 'destructive' as const, onPress: () => setPhoto(null) }] : []),
      { text: 'Vazgeç', style: 'cancel' as const },
    ]);
  }

  // Kitap kaydedildi (veya bu ISBN zaten katalogdaydı): durum seçimi ve kitaplığa ekleme ekranına geçilir.
  // Fotoğraf adres parametresiyle değil bellekte taşınır (dosya yolu parametrede bozulabiliyor).
  function openDetails(bookId: number) {
    if (photo !== null) setAddCover(bookId, photo);
    router.replace({ pathname: '/book-details', params: { bookId: String(bookId) } });
  }

  async function handleSave() {
    if (busy.current) return;
    Keyboard.dismiss();

    const request = buildCreateRequest(form);
    if (typeof request === 'string') {
      setError(request);
      return;
    }
    if (genre !== null) request.genre = genre;

    busy.current = true;
    setSaving(true);
    setError('');
    try {
      const created = await createBook(request);
      openDetails(created.id);
    } catch (e) {
      // Bu ISBN bu arada başka biri tarafından eklenmiş olabilir: kayıtlı kitaba geçilir.
      if (e instanceof ApiError && e.status === 409 && request.isbn) {
        try {
          openDetails((await searchByIsbn(request.isbn)).id);
          return;
        } catch {
          // asagidaki genel mesaj
        }
      }
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.navigation}>
        <BackButton onPress={goBack} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Manuel Ekle</Text>
        <Text style={styles.subtitle}>
          Kitap kayıtlarda yoksa bilgilerini sen yaz. Eklediğin kitabı başkaları da arayınca bulabilir.
        </Text>

        <Pressable
          onPress={choosePhoto}
          disabled={saving}
          accessibilityRole="button"
          accessibilityLabel={photo !== null ? 'Kapak fotoğrafını değiştir' : 'Kapak fotoğrafı ekle'}
          style={({ pressed }) => [styles.coverButton, pressed && styles.pressed]}>
          <View style={styles.coverShadow}>
            <BookCover
              title={form.title.trim() || 'Kapak'}
              uri={photo?.uri ?? null}
              width={96}
              height={144}
              radius={10}
              fontSize={12}
            />
          </View>
          <View style={styles.cameraBadge}>
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={16} tintColor={colors.surface} />
          </View>
        </Pressable>
        <Text style={styles.coverHint}>{photo !== null ? 'Kapak fotoğrafı seçildi' : 'Kapak fotoğrafı ekle · isteğe bağlı'}</Text>

        <View style={styles.form}>
          <Field label="Kitap adı">
            <AppInput
              icon={{ ios: 'book.closed', android: 'menu_book', web: 'menu_book' }}
              placeholder="Örn. Kocamın Karısı"
              value={form.title}
              onChangeText={change('title')}
              autoCapitalize="sentences"
              maxLength={MAX_TITLE}
              returnKeyType="next"
            />
          </Field>
          <Field label="Yazar">
            <AppInput
              icon={{ ios: 'person', android: 'person', web: 'person' }}
              placeholder="Örn. Alice Feeney"
              value={form.author}
              onChangeText={change('author')}
              autoCapitalize="words"
              maxLength={MAX_AUTHOR}
              returnKeyType="next"
            />
          </Field>
          <View style={styles.row}>
            <View style={styles.half}>
              <Field label="Sayfa sayısı" optional>
                <AppInput
                  icon={{ ios: 'doc.text', android: 'description', web: 'description' }}
                  placeholder="352"
                  value={form.pages}
                  onChangeText={change('pages')}
                  keyboardType="number-pad"
                  maxLength={5}
                />
              </Field>
            </View>
            <View style={styles.half}>
              <Field label="Yayın yılı" optional>
                <AppInput
                  icon={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                  placeholder="2026"
                  value={form.year}
                  onChangeText={change('year')}
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </Field>
            </View>
          </View>
          <Field label="ISBN" optional>
            <AppInput
              icon={{ ios: 'barcode', android: 'qr_code', web: 'qr_code' }}
              placeholder="10 veya 13 hane"
              value={form.isbn}
              onChangeText={change('isbn')}
              keyboardType="number-pad"
              maxLength={17}
            />
          </Field>

          <Field label="Tür" optional>
            {/* Acilan listede secili ture tekrar dokunmak secimi kaldirir. */}
            <GenreSelect value={genre} onSelect={(g) => setGenre((current) => (current === g ? null : g))} disabled={saving} />
          </Field>

          {error !== '' && <Text style={styles.error}>{error}</Text>}

          <AppButton title="Devam Et" onPress={() => void handleSave()} loading={saving} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Field({ label, optional = false, children }: { label: string; optional?: boolean; children: ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>
        {label}
        {optional ? <Text style={styles.optional}> · isteğe bağlı</Text> : null}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  navigation: { paddingHorizontal: 24, paddingTop: 4 },
  content: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 16, paddingBottom: 32 },
  title: { ...titleSizes.screenTitle, color: colors.primary, textAlign: 'center' },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center', marginTop: 8 },
  coverButton: { alignSelf: 'center', marginTop: 24 },
  pressed: { opacity: 0.85 },
  coverShadow: {
    borderRadius: 10,
    backgroundColor: colors.surface,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  cameraBadge: {
    position: 'absolute',
    right: -10,
    bottom: -10,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.background,
  },
  coverHint: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, textAlign: 'center', marginTop: 16 },
  form: { gap: 14, marginTop: 20 },
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, paddingHorizontal: 4 },
  optional: { fontFamily: fonts.sans, color: colors.muted },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  error: { fontFamily: fonts.sans, color: '#A75A5A', fontSize: 14, textAlign: 'center' },
});
