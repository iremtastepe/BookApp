// Türleri Tamamla: okudugu ama turu bilinmeyen kitaplari sirayla gosterir; kullanici ture dokununca kaydedilir
// ve siradaki kitaba gecilir. Istatistikler ekranindaki "Türü bilinmeyen N kitap" notundan acilir.

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ApiError } from '../api/ApiError';
import { fetchBooksMissingGenre, updateGenre } from '../api/genres';
import { AppButton } from '../components/AppButton';
import { BackButton } from '../components/BackButton';
import { BookCover } from '../components/BookCover';
import { GenreChips } from '../components/GenreChips';
import { ProgressBar } from '../components/ProgressBar';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';

export default function GenreFillScreen() {
  const list = useLoad(fetchBooksMissingGenre);
  // Bu oturumda islenen (kaydedilen veya atlanan) kitaplar; liste yenilense de tekrar gosterilmez.
  const [done, setDone] = useState<number[]>([]);
  const [saved, setSaved] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/progress', params: { tab: 'stats' } }));

  const books = list.data?.items ?? [];
  const remaining = books.filter((b) => !done.includes(b.id));
  const current = remaining[0] ?? null;
  const total = books.length;
  const position = total - remaining.length;

  async function choose(genre: string) {
    if (current === null || saving !== null) return;
    setSaving(genre);
    setError(null);
    try {
      await updateGenre(current.id, genre);
      setSaved((n) => n + 1);
      setDone((ids) => [...ids, current.id]);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Tür kaydedilemedi.');
    } finally {
      setSaving(null);
    }
  }

  function skip() {
    if (current === null) return;
    setError(null);
    setDone((ids) => [...ids, current.id]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <BackButton onPress={goBack} />
        <Text style={styles.topTitle}>Türleri Tamamla</Text>
        <View style={styles.topSpacer} />
      </View>

      {list.loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : list.error !== null && list.data === null ? (
        <View style={styles.center}>
          <Text style={styles.centerText}>{list.error}</Text>
          <View style={styles.wide}>
            <AppButton title="Tekrar Dene" onPress={() => void list.reload()} />
          </View>
        </View>
      ) : current === null ? (
        <View style={styles.center}>
          <Text style={styles.doneTitle}>{total === 0 ? 'Eksik tür yok' : 'Hepsi tamam!'}</Text>
          <Text style={styles.centerText}>
            {total === 0
              ? 'Okuduğun bütün kitapların türü belli.'
              : `${saved} kitabın türünü kaydettin.${saved < total ? ` ${total - saved} kitabı atladın.` : ''}`}
          </Text>
          <View style={styles.wide}>
            <AppButton title="İstatistiklere Dön" onPress={goBack} />
          </View>
        </View>
      ) : (
        <View style={styles.content}>
          <View style={styles.progress}>
            <Text style={styles.progressText}>
              {position + 1} / {total}
            </Text>
            <ProgressBar percent={(position / total) * 100} color={colors.secondary} />
          </View>

          <View style={styles.book}>
            <View style={styles.coverShadow}>
              <BookCover title={current.title} uri={current.coverImageUrl} width={110} height={165} radius={6} fontSize={13} />
            </View>
            <Text style={styles.title} numberOfLines={3}>
              {current.title}
            </Text>
            <Text style={styles.author}>{current.author}</Text>
          </View>

          <Text style={styles.question}>Bu kitap hangi türde?</Text>
          <GenreChips value={null} onSelect={(g) => void choose(g)} disabled={saving !== null} busy={saving} />
          {error !== null ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable onPress={skip} disabled={saving !== null} accessibilityRole="button" hitSlop={10} style={styles.skip}>
            <Text style={styles.skipText}>Bu kitabı atla →</Text>
          </Pressable>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 4 },
  topTitle: { ...titleSizes.barTitle, color: colors.primary },
  topSpacer: { width: 42 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  doneTitle: { fontFamily: fonts.serifBold, fontSize: 30, color: colors.primary },
  wide: { alignSelf: 'stretch', marginTop: 16 },
  content: { flex: 1, padding: 20, gap: 16 },
  progress: { gap: 6 },
  progressText: { fontFamily: fonts.bold, fontSize: 13, color: colors.muted, textAlign: 'right' },
  book: { alignItems: 'center', gap: 6 },
  coverShadow: { borderRadius: 6, shadowColor: '#2A1408', shadowOpacity: 0.22, shadowRadius: 8, shadowOffset: { width: 1, height: 5 }, elevation: 5, marginBottom: 6 },
  title: { fontFamily: fonts.serifBold, fontSize: 24, color: colors.primary, textAlign: 'center' },
  author: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  question: { fontFamily: fonts.serif, fontSize: 21, color: colors.primary, marginTop: 4 },
  error: { fontFamily: fonts.bold, fontSize: 13, color: '#A75A5A' },
  skip: { alignSelf: 'center', paddingVertical: 8 },
  skipText: { fontFamily: fonts.sans, fontSize: 14, color: colors.secondary },
});
