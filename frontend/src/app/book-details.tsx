import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  LayoutAnimation,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import {
  AddDetails,
  addBookWithDetails,
  AddProgress,
  emptyAddProgress,
  getBook,
  PartialAddError,
  validateAddDetails,
} from '../api/books';
import { uploadCover } from '../api/libraryItem';
import { clearAddCover, CoverPhoto, getAddCover, pickCoverPhoto } from '../utils/coverPhoto';
import { AddableStatus, ReadingStatus } from '../api/types';
import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BackButton } from '../components/BackButton';
import { BookCover } from '../components/BookCover';
import { DateField } from '../components/DateField';
import { GenreSelect } from '../components/GenreSelect';
import { RatingReview } from '../components/RatingReview';
import { StatusCards, statusLabel, statusOption } from '../components/StatusCards';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';
import {
  AddDateState,
  addDatesFor,
  DateChoice,
  defaultAddDateState,
  finishBounds,
  formatPartialDateTr,
  selectAddStatus,
  startBounds,
} from '../utils/dates';

// Bu uzunluktan uzun açıklamalar kısaltılır ("Devamını oku").
const LONG_DESCRIPTION = 110;
const MAX_PAGES = 10000;

// Sayfa sayisi alani -> gonderilecek deger. undefined: katalogdaki sayi aynen kalir (istek yok).
// Gecersizse { error }.
function pageCountChoice(text: string | null, catalog: number | null): { value: number | null | undefined } | { error: string } {
  if (text === null) return { value: undefined }; // kullanici alana dokunmadi
  const trimmed = text.trim();
  if (trimmed === '') return { value: catalog !== null ? null : undefined };
  const value = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || value < 1 || value > MAX_PAGES) return { error: `Sayfa sayısı 1 ile ${MAX_PAGES} arasında olmalı.` };
  return { value: value === catalog ? undefined : value };
}

function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Beklenmeyen bir hata oluştu.';
}

const formatRating = (rating: number) => String(rating).replace('.', ',');

// Ortak kitap detay / ekleme ekranı. Kitap Ekle (arama) ve ISBN Tara (barkod) akışlarının ikisi de buraya gelir:
// /book-details?bookId=<katalog id>. Elle ekleme ekranında kapak fotoğrafı seçildiyse (utils/coverPhoto'da
// bellekte durur) kitap kitaplığa eklenince bu fotoğraf kullanıcının kapağı olarak yüklenir.
//
// Akış: kullanıcı kitabı görür -> okuma durumu "Okumadım" seçili gelir, isterse değiştirir
// -> yalnızca o duruma ait alanlar açılır (tarihler; Okudum'da puan/yorum) -> kitaplığına ekler.
export default function BookDetailsScreen() {
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  const id = Number(bookId);
  const [photo, setPhoto] = useState<CoverPhoto | null>(() => getAddCover(id));
  const insets = useSafeAreaInsets();

  // Önceki ekrandaki ISBN alanının klavyesi açık kalmış olabilir (örn. "Ara" düğmesine dokunulduğunda
  // odak alandan ayrılmaz). Klavye açık kalırsa alt paneldeki "Kitaplığıma Ekle" düğmesini örter.
  useEffect(() => {
    Keyboard.dismiss();
  }, []);

  const loadBook = useCallback(
    () =>
      Number.isInteger(id) && id > 0
        ? getBook(id)
        : Promise.reject(new ApiError(400, 'Geçersiz kitap bilgisi.')),
    [id],
  );
  const load = useLoad(loadBook);
  const book = load.data;

  // Okuma durumu: varsayılan "Okumadım".
  const [status, setStatus] = useState<AddableStatus>(ReadingStatus.NotStarted);

  // Tarih durumu (kurallar utils/dates.ts'te): durum değişince tamamı o durumun varsayılanına sıfırlanır,
  // böylece önceki durumun tarihleri ne ekranda görünür ne de API'ye gider.
  const [dates, setDates] = useState<AddDateState>(() => defaultAddDateState(ReadingStatus.NotStarted));

  // Puan ve yorum durum değişince SİLİNMEZ (kullanıcı tekrar "Okudum"a dönerse korunur); ama yalnızca
  // "Okudum" seçiliyken görünür ve gönderilir.
  const [rating, setRating] = useState<number | null>(null);
  const [review, setReview] = useState('');
  // Kullanicinin sectigi tur. null: katalogdaki tur (varsa) gecerli; ekranda o gorunur.
  const [genre, setGenre] = useState<string | null>(null);
  // Sayfa sayisi alani. null: kullanici dokunmadi, katalogdaki sayi (varsa) gorunur.
  const [pages, setPages] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);

  // İşlem durumu
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false); // hızlı çift dokunuşta ikinci isteği engeller (state güncellemesi gecikebilir)
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<AddProgress>(emptyAddProgress());
  const [partial, setPartial] = useState<PartialAddError | null>(null);
  const [success, setSuccess] = useState<{ title: string; text: string; extra: string | null; cover: string | null } | null>(
    null,
  );

  // Durum adımı kaydedildiyse durum ve bitiş tarihi artık değiştirilemez (kitap yeniden eklenmez, yalnızca kalan adımlar yapılır).
  const statusLocked = progress.completed.includes('status');

  function goHome() {
    // Ekleme akışının tüm ekranlarını kapatıp Ana Sayfa'ya döner (sayaçlar sekme odağında yenilenir).
    if (router.canGoBack()) {
      router.dismissAll();
    } else {
      router.replace('/home');
    }
  }

  // Geçmişte okunan çok sayıda kitabı arka arkaya eklemek için: doğrudan (temiz) arama ekranına döner.
  // `fresh` arama ekranını temiz bir sayfaya sıfırlar; ekran yığında zaten varsa ona dönülür (yığın büyümez).
  function addAnother() {
    router.dismissTo({ pathname: '/add-book', params: { fresh: String(Date.now()) } });
  }

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  function handleSelectStatus(next: AddableStatus) {
    if (next === status) return;
    // Seçime göre açılan alanlar yumuşakça kayar (web'de etkisiz).
    if (Platform.OS !== 'web') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setStatus(next);
    setDates((state) => selectAddStatus(state, status, next));
    setError('');
  }

  function changeStart(start: DateChoice) {
    setDates((state) => ({ ...state, start }));
    setError('');
  }

  function changeFinish(finish: DateChoice) {
    setDates((state) => ({ ...state, finish }));
    setError('');
  }

  // Sunucuya gidecek seçimler: yalnızca seçili durumla ilgili alanlar dolu olur.
  const isRead = status === ReadingStatus.Read;
  const isReading = status === ReadingStatus.Reading;
  const isDnf = status === ReadingStatus.DidNotFinish;
  const details: AddDetails = {
    status,
    ...addDatesFor(dates, status),
    rating: isRead ? rating : null,
    review: isRead ? review : '',
    // Katalogdakiyle ayni tur secildiyse istek gerekmez.
    genre: genre !== null && genre !== book?.genre ? genre : null,
  };
  const pageChoice = pageCountChoice(pages, book?.pageCount ?? null);
  const pagesProblem = 'error' in pageChoice ? pageChoice.error : null;
  if ('value' in pageChoice && pageChoice.value !== undefined) details.pageCount = pageChoice.value;
  const problem = validateAddDetails(details);
  const pagesText = pages ?? (book?.pageCount != null ? String(book.pageCount) : '');
  const pagesFromCatalog = pages === null && book?.pageCount != null;

  // Kapak: katalogda kapagi olmayan kitapta kullanici fotograf ceker veya secer; kitap eklenince yuklenir.
  const canPickCover = book != null && (!book.coverImageUrl || photo !== null);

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
    // Web'de coklu dugmeli Alert yok: dogrudan dosya secimi acilir.
    if (Platform.OS === 'web') {
      void pick('library');
      return;
    }
    Alert.alert('Kapak fotoğrafı', 'Kitabın kapağını çek veya galeriden seç. Fotoğraf yalnızca senin kitaplığında görünür.', [
      { text: 'Fotoğraf çek', onPress: () => void pick('camera') },
      { text: 'Galeriden seç', onPress: () => void pick('library') },
      ...(photo !== null
        ? [{ text: 'Fotoğrafı kaldır', style: 'destructive' as const, onPress: () => { setPhoto(null); clearAddCover(id); } }]
        : []),
      { text: 'Vazgeç', style: 'cancel' as const },
    ]);
  }

  // Seçici sınırları: başlangıç bitişten sonra, bitiş başlangıçtan önce seçilemez (kısmi tarihlerle uyumlu).
  const startRange = startBounds(isRead ? (details.finishedDate ?? null) : null);
  const finishRange = finishBounds(details.startedDate ?? null);

  async function handleSubmit() {
    if (busy.current || book === null) return;

    const invalid = pagesProblem ?? validateAddDetails(details);
    if (invalid !== null) {
      setError(invalid);
      return;
    }

    busy.current = true;
    setSubmitting(true);
    setError('');
    try {
      // Tamamlanan adımlar (özellikle kitabı ekleyen POST) progress sayesinde tekrar yapılmaz.
      const added = await addBookWithDetails(book.id, details, progress);
      setPartial(null);

      // Kitap kitaplıkta; fotoğraf yüklenemezse ekleme yine başarılıdır, kullanıcı kapağı sonra ekleyebilir.
      let photoNote: string | null = null;
      if (photo !== null) {
        try {
          await uploadCover(added.id, photo);
          clearAddCover(id);
        } catch (e) {
          photoNote = `Kapak fotoğrafı yüklenemedi (${messageOf(e)}). Kitabın sayfasında kapağa dokunarak tekrar ekleyebilirsin.`;
        }
      }

      setSuccess({
        title: book.title,
        text: summary(details),
        extra: [ratingSummary(), photoNote].filter((line): line is string => line !== null).join('\n') || null,
        cover: photo !== null && photoNote === null ? photo.uri : book.coverImageUrl,
      });
    } catch (e) {
      if (e instanceof PartialAddError) {
        // Kitap kitaplığa eklendi, sonraki adım başarısız: kaldığı yerden devam edilecek.
        setProgress(e.progress);
        setPartial(e);
        setError(e.cause.message);
      } else {
        // Ekleme adımında hata (örn. 409: kitap zaten kitaplıkta) veya doğrulama/ağ hatası.
        setError(messageOf(e));
      }
    } finally {
      busy.current = false;
      setSubmitting(false);
    }
  }

  // Başarı ekranındaki tarih özeti: "Mayıs 2023" gibi; tarih yoksa boş.
  function summary(d: AddDetails): string {
    if (d.status === ReadingStatus.Reading) {
      if (d.startedUnknown) return 'Başlangıç tarihi bilinmiyor';
      if (d.startedDate) return formatPartialDateTr(d.startedDate);
    }
    if (d.status === ReadingStatus.Read) {
      if (d.finishedUnknown) return 'Bitiş tarihi bilinmiyor';
      if (d.finishedDate) return formatPartialDateTr(d.finishedDate);
    }
    return '';
  }

  function ratingSummary(): string | null {
    if (!isRead) return null;
    const parts: string[] = [];
    if (rating !== null) parts.push(`★ ${formatRating(rating)}`);
    if (review.trim() !== '') parts.push('Yorum eklendi');
    return parts.length > 0 ? parts.join(' · ') : null;
  }

  // ---- Kitap yükleniyor / yüklenemedi ----

  if (book === null) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.topBar}>
          <BackButton onPress={goBack} />
        </View>
        <View style={styles.center}>
          {load.error !== null ? (
            <>
              <Text style={styles.centerTitle}>Kitap yüklenemedi</Text>
              <Text style={styles.centerText}>{load.error}</Text>
              <View style={styles.centerAction}>
                <AppButton title="Tekrar Dene" onPress={() => void load.reload()} />
              </View>
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  // ---- Başarı ----

  if (success !== null) {
    const accent = statusOption(status)?.accent ?? colors.secondary;
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <View style={styles.successCover}>
            <View style={styles.coverShadow}>
              <BookCover title={success.title} uri={success.cover} width={96} height={144} radius={10} fontSize={12} />
            </View>
            <View style={styles.badge}>
              <SymbolView
                name={{ ios: 'checkmark', android: 'check', web: 'check' }}
                size={18}
                tintColor={colors.surface}
              />
            </View>
          </View>

          <Text style={styles.successTitle}>Kitaplığına eklendi</Text>
          <Text style={styles.successBook} numberOfLines={2}>
            {success.title}
          </Text>

          <View style={[styles.statusPill, { backgroundColor: accent }]}>
            <Text style={styles.statusPillText}>{statusLabel(status)}</Text>
          </View>
          {success.text !== '' ? <Text style={styles.centerText}>{success.text}</Text> : null}
          {success.extra ? <Text style={styles.centerText}>{success.extra}</Text> : null}

          <View style={styles.centerAction}>
            <AppButton title="Başka Kitap Ekle" onPress={addAnother} />
          </View>
          <Text style={styles.link} onPress={goHome} accessibilityRole="button">
            Ana Sayfa&apos;ya Dön
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // ---- Ana ekran ----

  const longDescription = (book.description?.length ?? 0) > LONG_DESCRIPTION;
  const inPartial = progress.completed.includes('add');
  const facts = [
    book.publishedYear !== null ? `${book.publishedYear}` : null,
    book.pageCount !== null ? `${book.pageCount} sayfa` : null,
    book.genre,
  ].filter((fact): fact is string => fact !== null && fact !== '');

  return (
    // Yalnızca ÜST güvenli alan burada uygulanır. Alt güvenli alanı (ana ekran çubuğu) alt panel kendi
    // arka planıyla doldurur; böylece panel ekranın en altına kadar uzanır, altında boşluk kalmaz.
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.topBar}>
        <BackButton onPress={goBack} />
        <Text style={styles.topTitle}>Kitabı Ekle</Text>
        <View style={styles.topSpacer} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}>
        {/* Kitap kartı: krem zemin, gölgeli kapak, serif başlık */}
        <View style={styles.heroCard}>
          <View style={styles.heroRow}>
            <Pressable
              onPress={choosePhoto}
              disabled={!canPickCover || submitting}
              accessibilityRole={canPickCover ? 'button' : undefined}
              accessibilityLabel={canPickCover ? (photo !== null ? 'Kapak fotoğrafını değiştir' : 'Kapak fotoğrafı ekle') : undefined}
              style={({ pressed }) => pressed && canPickCover && styles.pressed}>
              <View style={styles.coverShadow}>
                <BookCover
                  title={book.title}
                  uri={photo?.uri ?? book.coverImageUrl}
                  width={78}
                  height={117}
                  radius={8}
                  fontSize={11}
                />
              </View>
              {canPickCover ? (
                <View style={styles.cameraBadge}>
                  <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={14} tintColor={colors.surface} />
                </View>
              ) : null}
            </Pressable>

            <View style={styles.heroTexts}>
              <Text style={styles.heroTitle} numberOfLines={3}>
                {book.title}
              </Text>
              <Text style={styles.heroAuthor} numberOfLines={2}>
                {book.author}
              </Text>
              {facts.length > 0 ? (
                <Text style={styles.heroFacts} numberOfLines={2}>
                  {facts.join('  ·  ')}
                </Text>
              ) : null}
              {canPickCover ? (
                <Text style={styles.coverHint} onPress={choosePhoto} accessibilityRole="button">
                  {photo !== null ? 'Kapak fotoğrafın eklenecek · değiştir' : 'Kapak yok · fotoğrafını ekle'}
                </Text>
              ) : null}
            </View>
          </View>

          {book.description ? (
            <View style={styles.description}>
              <Text style={styles.descriptionText} numberOfLines={expanded ? undefined : 2}>
                {book.description}
              </Text>
              {longDescription ? (
                <Text style={styles.link} onPress={() => setExpanded((open) => !open)} accessibilityRole="button">
                  {expanded ? 'Daha az göster' : 'Devamını oku'}
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bu kitap senin için ne durumda?</Text>
          <StatusCards value={status} onChange={handleSelectStatus} disabled={submitting || statusLocked} />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Türü</Text>
          {/* Secili ture tekrar dokunmak secimi kaldirir (katalogdaki ture doner). */}
          <GenreSelect
            value={genre ?? book.genre}
            onSelect={(g) => setGenre((current) => (current === g ? null : g))}
            disabled={submitting || progress.completed.includes('genre')}
            placeholder="Tür seç · isteğe bağlı"
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Sayfa sayısı</Text>
          <AppInput
            icon={{ ios: 'doc.text', android: 'description', web: 'description' }}
            placeholder="Örn. 320 · isteğe bağlı"
            value={pagesText}
            onChangeText={(text) => {
              setPages(text.replace(/[^0-9]/g, ''));
              setError('');
            }}
            keyboardType="number-pad"
            maxLength={5}
            editable={!submitting && !progress.completed.includes('pageCount')}
          />
          {pagesProblem !== null ? (
            <Text style={styles.problem}>{pagesProblem}</Text>
          ) : pagesFromCatalog ? (
            <Text style={styles.caption}>Kitap bilgilerinden geldi; senin baskın farklıysa değiştirebilirsin.</Text>
          ) : null}
        </View>

        {isRead ? (
          <View style={styles.section}>
            <View style={styles.datesCard}>
              <DateField
                label="Başlangıç tarihi"
                caption="Gün, ay veya yıl · isteğe bağlı"
                icon={{ ios: 'play.circle', android: 'play_circle', web: 'play_circle' }}
                allowPartial
                choice={dates.start}
                onChange={changeStart}
                minDate={startRange.min}
                maxDate={startRange.max}
                disabled={submitting}
                divider
              />
              <DateField
                label="Bitiş tarihi"
                caption="Gün, ay veya yıl"
                icon={{ ios: 'flag', android: 'flag', web: 'flag' }}
                allowPartial
                choice={dates.finish}
                onChange={changeFinish}
                minDate={finishRange.min}
                maxDate={finishRange.max}
                disabled={submitting || statusLocked}
              />
            </View>
            {problem !== null ? <Text style={styles.problem}>{problem}</Text> : null}

            <RatingReview
              rating={rating}
              review={review}
              onRatingChange={setRating}
              onReviewChange={setReview}
              disabled={submitting}
            />
          </View>
        ) : null}

        {isReading || isDnf ? (
          <View style={styles.section}>
            <View style={styles.datesCard}>
              <DateField
                label="Başlangıç tarihi"
                caption={isDnf ? 'Gün, ay veya yıl · isteğe bağlı' : 'Gün, ay veya yıl · varsayılan: bugün'}
                icon={{ ios: 'play.circle', android: 'play_circle', web: 'play_circle' }}
                allowPartial
                choice={dates.start}
                onChange={changeStart}
                disabled={submitting}
              />
            </View>
            {problem !== null ? <Text style={styles.problem}>{problem}</Text> : null}
          </View>
        ) : null}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        {partial !== null ? (
          <View style={styles.notice}>
            <Text style={styles.noticeTitle}>{partial.message}</Text>
            <Text style={styles.noticeText}>Kitap yeniden eklenmez, yalnızca eksik adım denenir.</Text>
          </View>
        ) : null}

        {error !== '' ? <Text style={styles.error}>{error}</Text> : null}

        <AppButton
          title={inPartial ? 'Tekrar Dene' : 'Kitaplığıma Ekle'}
          onPress={() => void handleSubmit()}
          loading={submitting}
          disabled={problem !== null || pagesProblem !== null}
        />

        {inPartial && !submitting ? (
          <Text style={styles.link} onPress={goHome} accessibilityRole="button">
            Şimdilik böyle bırak
          </Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 4,
  },
  topTitle: { ...titleSizes.barTitle, color: colors.primary },
  topSpacer: { width: 44 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 24, gap: 18 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerTitle: { fontFamily: fonts.serif, fontSize: 27, color: colors.primary, textAlign: 'center' },
  centerText: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
  centerAction: { alignSelf: 'stretch', marginTop: 16 },
  successCover: { marginBottom: 6 },
  badge: {
    position: 'absolute',
    right: -12,
    bottom: -12,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.secondary,
    borderWidth: 3,
    borderColor: colors.background,
  },
  successTitle: { fontFamily: fonts.serif, fontSize: 31, color: colors.secondary, textAlign: 'center', marginTop: 14 },
  successBook: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, textAlign: 'center' },
  statusPill: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, marginTop: 2 },
  statusPillText: { fontFamily: fonts.bold, fontSize: 14, color: colors.surface },
  heroCard: {
    backgroundColor: colors.tint,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  coverShadow: {
    borderRadius: 8,
    backgroundColor: colors.surface,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  heroTexts: { flex: 1, gap: 4 },
  // lineHeight bilerek verilmedi: Serif yazı tipinin satır metrikleri geniştir; dar bir lineHeight iOS'ta
  // büyük harflerin ve Türkçe noktalı/şapkalı harflerin üst kısmını keser.
  heroTitle: { fontFamily: fonts.serif, fontSize: 25, color: colors.primary },
  heroAuthor: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  heroFacts: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 2 },
  description: { gap: 4, paddingTop: 2, borderTopWidth: 1, borderTopColor: colors.border, paddingVertical: 10 },
  descriptionText: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.text },
  section: { gap: 12 },
  sectionTitle: { fontFamily: fonts.serif, fontSize: 20, color: colors.primary },
  datesCard: {
    backgroundColor: colors.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 14,
  },
  caption: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, paddingHorizontal: 4 },
  pressed: { opacity: 0.85 },
  coverHint: { fontFamily: fonts.bold, fontSize: 12, color: colors.primary, textDecorationLine: 'underline', marginTop: 4 },
  cameraBadge: {
    position: 'absolute',
    right: -8,
    bottom: -8,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.tint,
  },
  problem: { fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A', paddingHorizontal: 4 },
  error: { fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A', textAlign: 'center' },
  scroll: { flex: 1 },
  footer: {
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  notice: {
    backgroundColor: colors.tint,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#A75A5A',
    padding: 12,
    gap: 4,
  },
  noticeTitle: { fontFamily: fonts.bold, fontSize: 14, color: '#A75A5A' },
  noticeText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.text },
});
