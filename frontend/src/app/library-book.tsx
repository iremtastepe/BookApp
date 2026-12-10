import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { archiveItem, restoreItem } from '../api/libraryItem';

import { AppButton } from '../components/AppButton';
import { BackButton } from '../components/BackButton';
import { Confirmation, ConfirmDialog } from '../components/book/ConfirmDialog';
import { CoverEditor } from '../components/book/CoverEditor';
import { DateSection } from '../components/book/DateSection';
import { GenreSection } from '../components/book/GenreSection';
import { OpinionSection } from '../components/book/OpinionSection';
import { PageSection } from '../components/book/PageSection';
import { Notice } from '../components/book/parts';
import { StatusPill } from '../components/book/StatusPill';
import { StatusSection } from '../components/book/StatusSection';
import { useLibraryItem } from '../hooks/useLibraryItem';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';

// Bu uzunluktan uzun açıklamalar kısaltılır ("Devamını oku").
const LONG_DESCRIPTION = 140;

// Kitaplıktaki tek bir kitabın yönetim ekranı: /library-book?id=<kitaplık kaydı id>.
// Her alan ayrı kaydedilir. Arşivdeki kayıt salt okunurdur.
export default function LibraryBookScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const item = useLibraryItem(Number(id));
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [expanded, setExpanded] = useState(false);
  // Durum secimi yalnizca baslik altindaki durum dugmesine dokununca acilir.
  const [statusOpen, setStatusOpen] = useState(false);
  const { record, book } = item;
  // Tur, kullanicinin secimi varsa o (kitaplik kaydindaki gecerli tur).
  const factLine = record === null ? '' : facts(record.genre, record.pageCount);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/library'));

  // Arsive kaldirma onayla yapilir. Kitap kitapliktan gizlenir; bilgileri silinmez,
  // istatistik ve hedef sayilari degismez (backend kurali).
  function askArchive() {
    if (record === null) return;
    const id = record.id;
    setConfirmation({
      title: 'Arşive kaldırılsın mı?',
      lines: [
        'Kitap, kitaplığındaki raflarda görünmez.',
        'Durumu, tarihleri, puanı ve yorumu silinmez; istatistik ve hedeflerin değişmez.',
        'İstediğin zaman Arşiv ekranından geri alabilirsin.',
      ],
      confirmLabel: 'Arşive Kaldır',
      onConfirm: () => {
        setStatusOpen(false);
        void item.save('archive', () => archiveItem(id), () => 'Kitap arşive kaldırıldı.');
      },
    });
  }

  function restore() {
    if (record === null) return;
    const id = record.id;
    void item.save('archive', () => restoreItem(id), () => 'Kitap kitaplığına geri döndü.');
  }

  // Puan veya yorum varsa "Favori, puan ve yorum" bolumu en uste alinir (kitabin ozeti gibi).
  const opinionFirst = record !== null && (record.rating !== null || (record.review ?? '').trim() !== '');
  const opinion =
    record === null ? null : (
      <OpinionSection
        key={`opinion-${record.status}`}
        item={item}
        locked={record.archivedAt !== null}
        ask={setConfirmation}
        book={record}
      />
    );

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <View style={styles.topBar}>
        <BackButton onPress={goBack} />
        <Text style={styles.topTitle}>Kitabı Yönet</Text>
        <View style={styles.topSpacer} />
      </View>

      {record === null ? (
        <View style={styles.center}>
          {item.error !== null ? (
            <>
              <Text style={styles.centerTitle}>Kitap yüklenemedi</Text>
              <Text style={styles.centerText}>{item.error}</Text>
              <View style={styles.retry}>
                <AppButton title="Tekrar Dene" onPress={() => void item.reload()} />
              </View>
            </>
          ) : (
            <ActivityIndicator color={colors.primary} />
          )}
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          {item.error !== null ? (
            <Text style={styles.warning} onPress={() => void item.reload()} accessibilityRole="button">
              {item.error} Yenilemek için dokun.
            </Text>
          ) : null}
          {record.archivedAt !== null ? (
            <View style={styles.archivedBox}>
              <Text style={styles.archivedText}>Bu kitap arşivde; yalnızca görüntülenebilir.</Text>
              <Pressable
                onPress={restore}
                disabled={item.saving !== null}
                accessibilityRole="button"
                style={({ pressed }) => [styles.restoreButton, pressed && styles.pressed]}>
                {item.saving === 'archive' ? (
                  <ActivityIndicator color={colors.surface} />
                ) : (
                  <Text style={styles.restoreText}>Arşivden Çıkar</Text>
                )}
              </Pressable>
              <Notice item={item} field="archive" />
            </View>
          ) : null}

          <View style={styles.hero}>
            <View style={styles.heroRow}>
              <CoverEditor
                item={item}
                locked={record.archivedAt !== null}
                ask={setConfirmation}
                book={record}
                width={86}
                height={129}
              />
              <View style={styles.heroTexts}>
                <Text style={styles.title}>{record.title}</Text>
                <Text style={styles.author}>{record.author}</Text>
                {factLine !== '' ? <Text style={styles.fact}>{factLine}</Text> : null}
                {book?.isbn ? <Text style={styles.fact}>ISBN {book.isbn}</Text> : null}
                <StatusPill
                  status={record.status}
                  open={statusOpen}
                  onPress={() => setStatusOpen((open) => !open)}
                  disabled={record.archivedAt !== null}
                />
              </View>
            </View>
            <Notice item={item} field="cover" />
            {book?.description ? (
              <View style={styles.description}>
                <Text style={styles.descriptionText} numberOfLines={expanded ? undefined : 3}>
                  {book.description}
                </Text>
                {book.description.length > LONG_DESCRIPTION ? (
                  <Text style={styles.link} onPress={() => setExpanded((open) => !open)} accessibilityRole="button">
                    {expanded ? 'Daha az göster' : 'Devamını oku'}
                  </Text>
                ) : null}
              </View>
            ) : null}
          </View>

          {/* key={record.status}: durum değişince kaydedilmemiş taslaklar bırakılır. */}
          {statusOpen ? (
            <StatusSection
              item={item}
              locked={record.archivedAt !== null}
              ask={setConfirmation}
              book={record}
              onSaved={() => setStatusOpen(false)}
            />
          ) : null}
          {/* Puan veya yorum verilmis kitapta favori/puan/yorum en ustte, diger bolumler altta. */}
          {opinionFirst ? opinion : null}
          <GenreSection item={item} locked={record.archivedAt !== null} ask={setConfirmation} book={record} />
          <PageSection
            key={`pages-${record.status}`}
            item={item}
            locked={record.archivedAt !== null}
            ask={setConfirmation}
            book={record}
          />
          <DateSection
            key={`dates-${record.status}`}
            item={item}
            locked={record.archivedAt !== null}
            ask={setConfirmation}
            book={record}
          />
          {opinionFirst ? null : opinion}

          {record.archivedAt === null ? (
            <View style={styles.archiveArea}>
              <Pressable
                onPress={askArchive}
                disabled={item.saving !== null}
                accessibilityRole="button"
                style={({ pressed }) => [styles.archiveButton, pressed && styles.pressed]}>
                {item.saving === 'archive' ? (
                  <ActivityIndicator color={colors.primary} />
                ) : (
                  <>
                    <SymbolView name={{ ios: 'archivebox', android: 'inventory_2', web: 'inventory_2' }} size={18} tintColor={colors.primary} />
                    <Text style={styles.archiveText}>Arşive Kaldır</Text>
                  </>
                )}
              </Pressable>
              <Notice item={item} field="archive" />
            </View>
          ) : null}
        </ScrollView>
      )}

      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </SafeAreaView>
  );
}

// "Roman · 724 sayfa"; bilinmeyenler atlanir.
function facts(genre: string | null, pageCount: number | null): string {
  return [genre, pageCount !== null ? `${pageCount} sayfa` : null].filter(Boolean).join(' · ');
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
  topSpacer: { width: 42 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerTitle: { fontFamily: fonts.serif, fontSize: 27, color: colors.primary, textAlign: 'center' },
  centerText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  retry: { alignSelf: 'stretch', marginTop: 16 },
  content: { padding: 20, paddingBottom: 40, gap: 24 },
  warning: {
    fontFamily: fonts.bold,
    fontSize: 13,
    lineHeight: 19,
    color: colors.primary,
    backgroundColor: colors.tint,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
  },
  pressed: { opacity: 0.8 },
  archivedBox: {
    backgroundColor: colors.tint,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 12,
    gap: 10,
  },
  archivedText: { fontFamily: fonts.bold, fontSize: 13, lineHeight: 19, color: colors.primary },
  restoreButton: {
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  restoreText: { fontFamily: fonts.bold, fontSize: 15, color: colors.surface },
  archiveArea: { gap: 8, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 16 },
  archiveButton: {
    height: 48,
    flexDirection: 'row',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  hero: {
    backgroundColor: colors.tint,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  heroRow: { flexDirection: 'row', gap: 16 },
  heroTexts: { flex: 1, gap: 4, justifyContent: 'center' },
  // lineHeight bilerek verilmedi: Serif yazı tipinde dar satır yüksekliği Türkçe harflerin üstünü keser.
  title: { fontFamily: fonts.serif, fontSize: 25, color: colors.primary },
  author: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  fact: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  description: { gap: 4, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 10 },
  descriptionText: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 20, color: colors.text },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary, textDecorationLine: 'underline' },
});
