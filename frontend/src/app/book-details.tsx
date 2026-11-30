import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Keyboard, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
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
import { AddableStatus, ReadingStatus, readingStatusLabels } from '../api/types';
import { AppButton } from '../components/AppButton';
import { BackButton } from '../components/BackButton';
import { BookHero } from '../components/BookHero';
import { DateField } from '../components/DateField';
import { StatusCards } from '../components/StatusCards';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { formatDateTr, LocalDate, todayLocal } from '../utils/dates';

// Başarı mesajının ekranda kalma süresi (ms), sonra Ana Sayfa'ya dönülür.
const SUCCESS_DISPLAY_MS = 1400;

// Bu uzunluktan uzun açıklamalar kısaltılır ("Devamını oku").
const LONG_DESCRIPTION = 220;

function messageOf(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  if (e instanceof Error) return e.message;
  return 'Beklenmeyen bir hata oluştu.';
}

// Ortak kitap detay / ekleme ekranı. Kitap Ekle (arama) ve ISBN Tara (barkod) akışlarının ikisi de buraya gelir:
// /book-details?bookId=<katalog id>. Kullanıcı kitabı kontrol eder, okuma durumunu ve (duruma göre) tarihleri seçer,
// kitaplığına ekler.
export default function BookDetailsScreen() {
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  const id = Number(bookId);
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

  // Seçimler
  const [status, setStatus] = useState<AddableStatus>(ReadingStatus.NotStarted);

  // Tarih seçimleri DURUMA GÖRE AYRI tutulur: Okuyorum'un başlangıç tarihi ile Okudum'un (isteğe bağlı)
  // başlangıç tarihi birbirinden bağımsızdır; bir durumda yapılan seçim diğerine taşınmaz.
  // Başka duruma geçip geri dönüldüğünde kullanıcının o durum için yaptığı seçim korunur.
  const [readingStart, setReadingStart] = useState<LocalDate | null>(null); // Okuyorum: varsayılan bugün
  const [readStart, setReadStart] = useState<LocalDate | null>(null); // Okudum: isteğe bağlı, boş başlar
  const [readFinish, setReadFinish] = useState<LocalDate | null>(null); // Okudum: varsayılan bugün
  const [finishedUnknown, setFinishedUnknown] = useState(false);
  const [expanded, setExpanded] = useState(false);

  // İşlem durumu
  const [submitting, setSubmitting] = useState(false);
  const busy = useRef(false); // hızlı çift dokunuşta ikinci isteği engeller (state güncellemesi gecikebilir)
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<AddProgress>(emptyAddProgress());
  const [partial, setPartial] = useState<PartialAddError | null>(null);
  const [success, setSuccess] = useState<{ title: string; text: string } | null>(null);

  // Durum adımı kaydedildiyse durum ve bitiş tarihi artık değiştirilemez (kitap yeniden eklenmez, yalnızca kalan adımlar yapılır).
  const statusLocked = progress.completed.includes('status');

  useEffect(() => {
    if (success === null) return;
    const timer = setTimeout(goHome, SUCCESS_DISPLAY_MS);
    return () => clearTimeout(timer);
  }, [success]);

  function goHome() {
    // Ekleme akışının tüm ekranlarını kapatıp Ana Sayfa'ya döner (sayaçlar sekme odağında yenilenir).
    if (router.canGoBack()) {
      router.dismissAll();
    } else {
      router.replace('/home');
    }
  }

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/home');
    }
  }

  function handleSelectStatus(next: AddableStatus) {
    setStatus(next);
    setError('');

    // Yalnızca o durum İLK kez seçildiğinde varsayılan atanır; sonraki geçişlerde kullanıcının seçimi korunur.
    if (next === ReadingStatus.Reading && readingStart === null) {
      setReadingStart(todayLocal()); // Okuyorum: başlangıç varsayılan bugün
    } else if (next === ReadingStatus.Read && readFinish === null && !finishedUnknown) {
      setReadFinish(todayLocal()); // Okudum: bitiş varsayılan bugün; başlangıç BOŞ kalır
    }
  }

  function handleUnknownChange(unknown: boolean) {
    setFinishedUnknown(unknown);
    setError('');
    // "Hatırlamıyorum" kapatılınca bitiş tarihi (hiç seçilmediyse) bugüne döner.
    if (!unknown && readFinish === null) setReadFinish(todayLocal());
  }

  // Sunucuya gidecek seçimler: yalnızca seçili durumla ilgili tarihler dolu olur.
  const startedDate =
    status === ReadingStatus.Reading ? readingStart : status === ReadingStatus.Read ? readStart : null;
  const details: AddDetails = {
    status,
    startedDate,
    finishedDate: status === ReadingStatus.Read && !finishedUnknown ? readFinish : null,
    finishedUnknown: status === ReadingStatus.Read ? finishedUnknown : false,
  };
  const problem = validateAddDetails(details);

  async function handleSubmit() {
    if (busy.current || book === null) return;

    const invalid = validateAddDetails(details);
    if (invalid !== null) {
      setError(invalid);
      return;
    }

    busy.current = true;
    setSubmitting(true);
    setError('');
    try {
      // Tamamlanan adımlar (özellikle kitabı ekleyen POST) progress sayesinde tekrar yapılmaz.
      await addBookWithDetails(book.id, details, progress);
      setPartial(null);
      setSuccess({ title: book.title, text: summary() });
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

  // Başarı ekranındaki özet: "Okudum · 20 Kasım 2026"
  function summary(): string {
    const label = readingStatusLabels[status];
    if (status === ReadingStatus.Reading && startedDate !== null) return `${label} · ${formatDateTr(startedDate)}`;
    if (status === ReadingStatus.Read) {
      if (finishedUnknown) return `${label} · Bitiş tarihi bilinmiyor`;
      if (readFinish !== null) return `${label} · ${formatDateTr(readFinish)}`;
    }
    return label;
  }

  // ---- Kitap yükleniyor / yüklenemedi ----

  if (book === null) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.navigation}>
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
    return (
      <SafeAreaView style={styles.screen}>
        <View style={styles.center}>
          <SymbolView
            name={{ ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' }}
            size={72}
            tintColor={colors.secondary}
          />
          <Text style={styles.successTitle}>Kitap kitaplığına eklendi</Text>
          <Text style={styles.successBook}>{success.title}</Text>
          <Text style={styles.centerText}>{success.text}</Text>
          <View style={styles.centerAction}>
            <AppButton title="Ana Sayfa'ya Dön" onPress={goHome} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ---- Ana ekran ----

  const isRead = status === ReadingStatus.Read;
  const isReading = status === ReadingStatus.Reading;
  const longDescription = (book.description?.length ?? 0) > LONG_DESCRIPTION;
  const inPartial = progress.completed.includes('add');

  return (
    // Yalnızca ÜST güvenli alan burada uygulanır. Alt güvenli alanı (ana ekran çubuğu) alt panel kendi
    // arka planıyla doldurur; böylece panel ekranın en altına kadar uzanır, altında boşluk kalmaz.
    <SafeAreaView edges={['top']} style={styles.screen}>
      <View style={styles.navigation}>
        <BackButton onPress={goBack} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}>
        <BookHero book={book} />

        {book.description ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Açıklama</Text>
            <Text style={styles.description} numberOfLines={expanded ? undefined : 4}>
              {book.description}
            </Text>
            {longDescription ? (
              <Text style={styles.link} onPress={() => setExpanded((open) => !open)} accessibilityRole="button">
                {expanded ? 'Daha az göster' : 'Devamını oku'}
              </Text>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Okuma durumu</Text>
          <StatusCards value={status} onChange={handleSelectStatus} disabled={submitting || statusLocked} />
        </View>

        {isReading || isRead ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Tarihler</Text>

            <DateField
              // Okuyorum ve Okudum için ayrı alanlar (ayrı state): biri diğerinin değerini devralmaz.
              key={isRead ? 'read-start' : 'reading-start'}
              label="Başlangıç tarihi"
              hint={isRead ? 'İsteğe bağlı' : undefined}
              value={startedDate}
              onChange={(date) => {
                (isRead ? setReadStart : setReadingStart)(date);
                setError('');
              }}
              clearable={isRead}
              // Başlangıç, seçilmiş bir bitiş tarihinden sonra olamaz.
              maxDate={isRead && !finishedUnknown && readFinish !== null ? readFinish : undefined}
              disabled={submitting}
            />

            {isRead ? (
              <>
                {/* "Hatırlamıyorum" anahtarı Bitiş alanının kartının İÇİNDE, tarih satırının hemen altında durur:
                    tek grup. Anahtar açılınca tarih satırı "Bilinmiyor" olur (alan yok olmaz, ekran zıplamaz). */}
                <DateField
                  label="Bitiş tarihi"
                  value={finishedUnknown ? null : readFinish}
                  placeholder="Bilinmiyor"
                  onChange={(date) => {
                    setReadFinish(date);
                    setError('');
                  }}
                  // Bitiş, seçilmiş bir başlangıç tarihinden önce olamaz.
                  minDate={startedDate ?? undefined}
                  disabled={submitting || statusLocked || finishedUnknown}
                  footer={
                    <View style={[styles.switchRow, (submitting || statusLocked) && styles.dim]}>
                      <Text style={styles.switchLabel}>Bitiş tarihini hatırlamıyorum</Text>
                      <Switch
                        value={finishedUnknown}
                        onValueChange={handleUnknownChange}
                        disabled={submitting || statusLocked}
                        trackColor={{ false: colors.border, true: colors.primary }}
                        accessibilityLabel="Bitiş tarihini hatırlamıyorum"
                      />
                    </View>
                  }
                />

                {finishedUnknown ? (
                  <Text style={styles.note}>
                    Okunan kitap sayına eklenir; ancak tarihi bilinmediği için yıllık hedefe ve aylık/yıllık
                    istatistiklere dahil edilmez.
                  </Text>
                ) : null}
              </>
            ) : null}

            {problem !== null ? <Text style={styles.error}>{problem}</Text> : null}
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
          disabled={problem !== null}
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
  navigation: { paddingHorizontal: 20, paddingTop: 4 },
  content: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 28, gap: 22 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerTitle: { fontFamily: fonts.serif, fontSize: 24, color: colors.primary, textAlign: 'center' },
  centerText: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted, textAlign: 'center', lineHeight: 22 },
  centerAction: { alignSelf: 'stretch', marginTop: 16 },
  successTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.secondary, textAlign: 'center', marginTop: 8 },
  successBook: { fontFamily: fonts.bold, fontSize: 16, color: colors.text, textAlign: 'center' },
  section: { gap: 12 },
  sectionTitle: { fontFamily: fonts.serif, fontSize: 19, color: colors.primary },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 8,
  },
  description: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.text },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 14,
  },
  // Bitiş tarihi kartının içindeki satır: kendi çerçevesi yok, kartın parçası.
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 44,
  },
  switchLabel: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  dim: { opacity: 0.55 },
  note: {
    fontFamily: fonts.sans,
    fontSize: 13,
    lineHeight: 19,
    color: colors.muted,
    backgroundColor: colors.tint,
    borderRadius: 12,
    padding: 12,
  },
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
