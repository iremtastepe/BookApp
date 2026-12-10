import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FilterKey } from '../../api/library';

import {
  countByStatus,
  currentYear,
  fetchCurrentYearGoal,
  fetchOverview,
  fetchReadingBooks,
  fetchRecentlyFinished,
  toReadCount,
} from '../../api/home';
import { AnnualReadingGoalDto, OverviewStatisticsDto, ReadingStatus, UserBookDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { BookCover } from '../../components/BookCover';
import { LuneraMark } from '../../components/brand/LuneraMark';
import { ProgressBar } from '../../components/ProgressBar';
import { ReadingShelf } from '../../components/home/ReadingShelf';
import { useBookcaseTheme } from '../../hooks/useBookcaseTheme';
import { useLoad } from '../../hooks/useLoad';
import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes, woodTones } from '../../theme/tokens';

type Icon = SymbolViewProps['name'];

const soon = (title: string) => Alert.alert(title, 'Bu özellik yakında.');

// Kitapligi belirli bir rafla acar. `at` her dokunusta degisir (kitaplik ekrani secimi yeniden uygular).
const openLibrary = (status: FilterKey) =>
  router.navigate({ pathname: '/library', params: { status, at: String(Date.now()) } });

const openBook = (book: UserBookDto) => router.push({ pathname: '/library-book', params: { id: String(book.id) } });
const addBook = () => router.push('/add-book');
// Hedefler ekranini hedef penceresi acik olarak acar (`edit` her dokunusta degisir).
const openGoalEditor = () => router.navigate({ pathname: '/goals', params: { edit: String(Date.now()) } });

const bookIcon: Icon = { ios: 'book', android: 'menu_book', web: 'menu_book' };

// Ustteki uc istatistik karti. Degerler GET /api/Statistics/overview yanitindan hesaplanir.
// "Okumadım" = henuz baslanmamis (NotStarted) + siradaki (NextUp) kitaplar.
const statCards: { label: string; icon: Icon; color: string; filter: FilterKey; value: (o: OverviewStatisticsDto) => number }[] = [
  { label: 'Toplam Kitap', icon: bookIcon, color: colors.primary, filter: 'all', value: (o) => o.totalBooks },
  {
    label: 'Okunan',
    icon: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
    color: colors.secondary,
    filter: 'read',
    value: (o) => countByStatus(o, ReadingStatus.Read),
  },
  {
    label: 'Okumadım',
    icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
    color: colors.primary,
    filter: 'unread',
    value: toReadCount,
  },
];

const actions: { label: string; icon: Icon; color: string; onPress: () => void }[] = [
  { label: 'Kitap Ekle', icon: { ios: 'plus', android: 'add', web: 'add' }, color: colors.secondary, onPress: addBook },
  {
    label: 'ISBN Tara',
    icon: { ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
    color: colors.primary,
    onPress: () => router.push('/scan-isbn'),
  },
  {
    label: 'Keşfet',
    icon: { ios: 'magnifyingglass', android: 'search', web: 'search' },
    color: colors.primary,
    onPress: () => router.navigate('/explore'),
  },
  {
    label: 'İstatistikler',
    icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' },
    color: colors.secondary,
    onPress: () => router.push('/statistics'),
  },
  {
    label: 'Arşiv',
    icon: { ios: 'archivebox', android: 'inventory_2', web: 'inventory_2' },
    color: colors.primary,
    onPress: () => router.push('/archive'),
  },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const { theme } = useBookcaseTheme();
  const overview = useLoad(fetchOverview);
  const reading = useLoad(fetchReadingBooks);
  const finished = useLoad(fetchRecentlyFinished);
  const goal = useLoad(fetchCurrentYearGoal);
  const [shelfWidth, setShelfWidth] = useState(0);

  // Cekerek yenile: tum bolumler birlikte yeniden yuklenir.
  const [refreshing, setRefreshing] = useState(false);
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([overview.reload(), reading.reload(), finished.reload(), goal.reload()]);
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
        {/* Ust bilgi: bildirimler, marka, ayarlar */}
        <View style={styles.header}>
          <Pressable style={styles.side} onPress={() => soon('Bildirimler')} accessibilityRole="button" accessibilityLabel="Bildirimler">
            <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={24} tintColor={colors.text} />
            <View style={styles.dot} />
          </Pressable>
          <View style={styles.brandBox}>
            <LuneraMark width={62} />
            <Text style={styles.brand}>Lunera</Text>
          </View>
          <Pressable style={[styles.side, styles.avatar]} onPress={() => router.navigate('/profile')} accessibilityRole="button" accessibilityLabel="Profil">
            <Text style={styles.avatarText}>{(user?.username ?? '?').charAt(0).toLocaleUpperCase('tr-TR')}</Text>
          </Pressable>
        </View>

        <View style={styles.sloganRow}>
          <View style={styles.line} />
          <Text style={styles.slogan}>Sayfalardan yıldızlara</Text>
          <View style={styles.line} />
        </View>

        {/* Selamlama */}
        <View style={styles.greetingBox}>
          <View style={styles.greetingRow}>
            <Text style={styles.welcome} numberOfLines={1} adjustsFontSizeToFit>
              Merhaba, {user?.username}
            </Text>
          </View>
          <Text style={styles.subtitle}>Bugün kendine birkaç sayfa ayır.</Text>
        </View>

        {/* Toplam / Okunan / Okumadim */}
        <View style={styles.statBlock}>
          <View style={styles.row}>
            {statCards.map((s) => (
              <Pressable
                key={s.label}
                onPress={() => openLibrary(s.filter)}
                accessibilityRole="button"
                accessibilityLabel={`${s.label}, kitaplıkta göster`}
                style={({ pressed }) => [styles.stat, pressed && styles.pressed]}>
                <SymbolView name={s.icon} size={26} tintColor={s.color} />
                <View style={styles.flex}>
                  <Text style={[styles.statNumber, { color: s.color }]}>{overview.data ? s.value(overview.data) : '–'}</Text>
                  <Text style={styles.tileText} numberOfLines={1} adjustsFontSizeToFit>
                    {s.label}
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
          {overview.error !== null ? <SectionError message={overview.error} onRetry={overview.reload} /> : null}
        </View>

        {/* Su An Okuduklarim: Kitapligim'daki dolabin aynisi, secilen renkte */}
        <View style={styles.shelf} onLayout={(e) => setShelfWidth(e.nativeEvent.layout.width)}>
          {shelfWidth > 0 ? (
            <ReadingShelf
              width={shelfWidth}
              theme={theme}
              books={reading.data?.items ?? null}
              error={reading.error}
              onRetry={reading.reload}
              onOpen={openBook}
              onAdd={addBook}
              onSeeAll={() => openLibrary('reading')}
            />
          ) : null}
        </View>

        {/* Yillik hedef */}
        <GoalCard goal={goal.data} error={goal.error} onRetry={goal.reload} />

        {/* Son Bitirdiklerim */}
        <View style={styles.card}>
          <View style={styles.sectionHeader}>
            <SymbolView name={{ ios: 'clock', android: 'schedule', web: 'schedule' }} size={22} tintColor={colors.primary} />
            <Text style={styles.heading} numberOfLines={1}>
              Son Bitirdiklerim
            </Text>
            <Pressable onPress={() => openLibrary('read')} hitSlop={10} accessibilityRole="button">
              <Text style={styles.action}>Tümünü Gör →</Text>
            </Pressable>
          </View>

          {finished.data !== null && finished.data.length > 0 ? (
            <View style={styles.finishedRow}>
              {finished.data.map((book) => (
                <Pressable
                  key={book.id}
                  onPress={() => openBook(book)}
                  accessibilityRole="button"
                  accessibilityLabel={`${book.title}, ${book.author}`}
                  style={({ pressed }) => [styles.finished, pressed && styles.pressed]}>
                  <View style={styles.coverShadow}>
                    <BookCover title={book.title} uri={book.coverImageUrl} width={72} height={108} radius={4} fontSize={11} />
                  </View>
                  <Stars rating={book.rating} />
                </Pressable>
              ))}
              {/* Az kitap varsa kapaklar sola yaslanir, ayni boyda kalir. */}
              {Array.from({ length: Math.max(0, 4 - finished.data.length) }, (_, i) => (
                <View key={`gap-${i}`} style={styles.finished} />
              ))}
            </View>
          ) : null}

          {finished.data !== null && finished.data.length === 0 ? (
            <Text style={styles.subtitleSmall}>Bitirdiğin kitaplar burada görünecek.</Text>
          ) : null}
          {finished.error !== null ? <SectionError message={finished.error} onRetry={finished.reload} /> : null}
        </View>

        {/* Kisayollar */}
        <View style={styles.row}>
          {actions.map((a) => (
            <Pressable key={a.label} style={({ pressed }) => [styles.tile, pressed && styles.pressed]} onPress={a.onPress} accessibilityRole="button">
              <SymbolView name={a.icon} size={28} tintColor={a.color} />
              <Text style={styles.tileText} numberOfLines={1} adjustsFontSizeToFit>
                {a.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

// Yillik okuma hedefi: baslik, "8 / 40 kitap", yuzde ve ilerleme cubugu. Hedef yoksa davet metni.
function GoalCard({ goal, error, onRetry }: { goal: AnnualReadingGoalDto | null; error: string | null; onRetry: () => void }) {
  const missing = goal !== null && goal.targetBooks === null;
  return (
    <View style={styles.card}>
      <View style={styles.sectionHeader}>
        <SymbolView name={{ ios: 'target', android: 'track_changes', web: 'track_changes' }} size={22} tintColor={colors.primary} />
        <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>
          Yıllık Okuma Hedefim
        </Text>
        <Pressable onPress={openGoalEditor} hitSlop={10} accessibilityRole="button">
          <Text style={styles.action}>{missing ? 'Hedef Belirle' : 'Hedefi Düzenle'} →</Text>
        </Pressable>
      </View>

      {goal !== null && goal.targetBooks !== null ? (
        <>
          <View style={styles.goalRow}>
            <Text style={styles.goalLine}>
              <Text style={styles.goalNumber}>{goal.readBooksCount}</Text> / {goal.targetBooks} kitap
            </Text>
            <Text style={styles.goalLine}>%{Math.round(goal.percentage ?? 0)}</Text>
          </View>
          {/* Hedef asilirsa yuzde 100'un ustune cikabilir; cubuk 100'de durur. */}
          <ProgressBar percent={Math.min(100, goal.percentage ?? 0)} color={colors.secondary} />
        </>
      ) : null}

      {missing ? (
        <>
          <View>
            <Text style={styles.goalLine}>{currentYear()} için henüz bir hedef belirlemedin.</Text>
            <Text style={styles.goalLine}>Bu yıl kaç kitap okumak istediğini seç.</Text>
          </View>
          <ProgressBar percent={0} color={colors.secondary} />
        </>
      ) : null}

      {error !== null ? <SectionError message={error} onRetry={onRetry} /> : null}
    </View>
  );
}

// Bes yildiz; puan 0,5 adimli. Puansiz kitapta bos yildizlar.
function Stars({ rating }: { rating: number | null }) {
  return (
    <View style={styles.stars} accessibilityLabel={rating !== null ? `${rating} yıldız` : 'Puan yok'}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = rating === null ? 0 : Math.max(0, Math.min(1, rating - (star - 1)));
        return (
          <View key={star} style={styles.star}>
            <Text style={[styles.starGlyph, styles.starEmpty]}>★</Text>
            <View style={[styles.starFill, { width: STAR * fill }]}>
              <Text style={[styles.starGlyph, styles.starFull]}>★</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function SectionError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.errorBox}>
      <Text style={styles.errorText}>{message}</Text>
      <Pressable onPress={onRetry} hitSlop={10}>
        <Text style={styles.action}>Tekrar dene →</Text>
      </Pressable>
    </View>
  );
}

const STAR = 13;
// Kartlar uygulamanin geri kalaniyla ayni: kagit zemin, keten cerceve (kitap ekranlari ve sekme cubugu da boyle).
const CARD = colors.surface;
const CARD_BORDER = colors.border;
const shadow = { shadowColor: '#5A3A35', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 28, gap: 14 },
  flex: { flex: 1 },
  row: { flexDirection: 'row', gap: 8 },
  pressed: { opacity: 0.8, transform: [{ scale: 0.97 }] },

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  side: { width: 42, height: 42, marginTop: 14, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 7, right: 8, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.primary },
  avatar: { borderRadius: 21, backgroundColor: palette.primaryTint },
  avatarText: { fontFamily: fonts.serif, fontSize: 21, color: colors.primary },
  brandBox: { alignItems: 'center' },
  brand: { fontFamily: fonts.serif, fontSize: 30, color: colors.primary, marginTop: -6 },
  sloganRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: -18 },
  line: { width: 48, height: 1, backgroundColor: '#BE8F98' },
  slogan: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },

  greetingBox: { alignItems: 'center', gap: 2 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: '100%' },
  welcome: { flexShrink: 1, fontFamily: fonts.serifBold, fontSize: 25, color: colors.primary },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, textAlign: 'center' },
  subtitleSmall: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },

  statBlock: { gap: 8 },
  stat: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 7,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    ...shadow,
  },
  statNumber: { fontFamily: fonts.serif, fontSize: 28 },

  shelf: { marginHorizontal: -8 },

  card: { backgroundColor: CARD, borderRadius: 18, borderWidth: 1, borderColor: CARD_BORDER, padding: 14, gap: 12, ...shadow },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flex: 1, ...titleSizes.cardTitle, color: colors.primary },
  action: { fontFamily: fonts.sans, fontSize: 13, color: colors.secondary },

  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  goalLine: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted },
  goalNumber: { fontFamily: fonts.serif, fontSize: 40, color: colors.primary },

  finishedRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  finished: { flex: 1, alignItems: 'center', gap: 6 },
  coverShadow: {
    borderRadius: 4,
    shadowColor: '#2A1408',
    shadowOpacity: 0.22,
    shadowRadius: 6,
    shadowOffset: { width: 1, height: 4 },
    elevation: 4,
  },
  stars: { flexDirection: 'row', gap: 1 },
  star: { width: STAR, height: STAR + 2, alignItems: 'center', justifyContent: 'center' },
  starGlyph: { fontSize: STAR, lineHeight: STAR + 2 },
  starEmpty: { color: '#D9CCB7' },
  starFull: { color: woodTones.brass },
  starFill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },

  tile: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 15,
    paddingHorizontal: 4,
    gap: 8,
    backgroundColor: CARD,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: CARD_BORDER,
    ...shadow,
  },
  tileText: { fontFamily: fonts.sans, fontSize: 12, color: colors.text },

  errorBox: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 12, color: '#A75A5A' },
});
