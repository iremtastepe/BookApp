import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  countByStatus,
  currentYear,
  fetchCurrentYearGoal,
  fetchOverview,
  fetchReadingBooks,
  toReadCount,
} from '../../api/home';
import { OverviewStatisticsDto, ReadingStatus, UserBookDto } from '../../api/types';
import { useAuth } from '../../auth/AuthContext';
import { ProgressBar } from '../../components/ProgressBar';
import { useLoad } from '../../hooks/useLoad';
import { colors, fonts } from '../../theme/colors';

type Icon = SymbolViewProps['name'];

const bookIcon: Icon = { ios: 'book', android: 'menu_book', web: 'menu_book' };

// Üstteki üç istatistik kartı. Değerler GET /api/Statistics/overview yanıtından hesaplanır.
// "Okumadım" = henüz başlanmamış (NotStarted) + sıradaki (NextUp) kitaplar.
const statCards: { label: string; icon: Icon; color: string; value: (o: OverviewStatisticsDto) => number }[] = [
  { label: 'Toplam Kitap', icon: bookIcon, color: colors.primary, value: (o) => o.totalBooks },
  {
    label: 'Okunan',
    icon: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' },
    color: colors.secondary,
    value: (o) => countByStatus(o, ReadingStatus.Read),
  },
  {
    label: 'Okumadım',
    icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' },
    color: colors.primary,
    value: toReadCount,
  },
];

// Kapak görseli. Kitabın kapağı yoksa veya yüklenemezse, başlık yazılı renkli kapak gösterilir.
function BookCover({ title, uri }: { title: string; uri: string | null }) {
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return <Image source={{ uri }} style={styles.coverImage} resizeMode="cover" onError={() => setFailed(true)} />;
  }

  return (
    <View style={[styles.cover, { backgroundColor: colors.primary }]}>
      <Text style={styles.coverText} numberOfLines={5}>{title}</Text>
    </View>
  );
}

// "114 / 184 sayfa". Sayfa bilgisi eksikse elimizdeki kadarını gösterir.
function pageText(book: UserBookDto): string | null {
  if (book.currentPage !== null && book.pageCount !== null) return `${book.currentPage} / ${book.pageCount} sayfa`;
  if (book.currentPage !== null) return `${book.currentPage}. sayfa`;
  return null;
}

// Bir bölüm yüklenemediğinde: hata metni ve "Tekrar dene" bağlantısı (diğer bölümler çalışmaya devam eder).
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

const actions: { label: string; icon: Icon; color: string; route?: '/add-book' | '/scan-isbn' }[] = [
  { label: 'Kitap Ekle', icon: { ios: 'plus', android: 'add', web: 'add' }, color: colors.secondary, route: '/add-book' },
  {
    label: 'ISBN Tara',
    icon: { ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' },
    color: colors.primary,
    route: '/scan-isbn', // Kitap Ekle'den ayrı: yalnızca kamera / barkod tarama akışı
  },
  { label: 'Arşiv', icon: { ios: 'archivebox', android: 'archive', web: 'archive' }, color: colors.primary },
  { label: 'İstatistikler', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }, color: colors.secondary },
];

const soon = (title: string) => Alert.alert(title, 'Bu özellik yakında.');

// "Tümünü Gör": kitaplığı Okuyorum rafıyla açar. `at` her dokunuşta değişir (ekran seçimi yeniden uygular).
const openReadingShelf = () =>
  router.navigate({ pathname: '/library', params: { status: 'reading', at: String(Date.now()) } });

function SectionHeader({ icon, title, action, onPress }: { icon: Icon; title: string; action: string; onPress?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <SymbolView name={icon} size={22} tintColor={colors.primary} />
      <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      <Pressable onPress={onPress ?? (() => soon(action))} hitSlop={10}>
        <Text style={styles.action}>{action} →</Text>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();
  const overview = useLoad(fetchOverview);
  const reading = useLoad(fetchReadingBooks);
  const goal = useLoad(fetchCurrentYearGoal);
  // Hedef henüz belirlenmemişse backend targetBooks alanını null döndürür.
  const goalMissing = goal.data !== null && goal.data.targetBooks === null;

  // Çekerek yenile: üç bölüm birlikte yeniden yüklenir.
  const [refreshing, setRefreshing] = useState(false);
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all([overview.reload(), reading.reload(), goal.reload()]);
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
        <View style={styles.header}>
          <Pressable style={styles.side} onPress={() => soon('Bildirimler')} accessibilityLabel="Bildirimler">
            <SymbolView name={{ ios: 'bell', android: 'notifications', web: 'notifications' }} size={28} tintColor={colors.text} />
            <View style={styles.dot} />
          </Pressable>
          <View style={styles.brandBox}>
            <Image source={require('../../../assets/images/icon-lunera.png')} style={styles.logo} resizeMode="contain" />
            <Text style={styles.brand}>Lunera</Text>
          </View>
          <View style={[styles.side, styles.avatar]}>
            <Text style={styles.avatarText}>{(user?.username ?? '?').charAt(0).toUpperCase()}</Text>
          </View>
        </View>

        <View style={styles.sloganRow}>
          <View style={styles.line} />
          <Text style={styles.slogan}>Sayfalardan yıldızlara</Text>
          <View style={styles.line} />
        </View>

        <View>
          <Text style={styles.welcome}>Hoş geldin, {user?.username}!</Text>
          <Text style={styles.subtitle}>Bugün de birkaç sayfa okumaya ne dersin?</Text>
        </View>

        <View style={styles.block}>
          <View style={styles.row}>
            {statCards.map((s) => (
              <View key={s.label} style={[styles.tintCard, styles.stat]}>
                <SymbolView name={s.icon} size={26} tintColor={s.color} />
                <View style={styles.flex}>
                  <Text style={[styles.number, { color: s.color }]}>
                    {overview.data ? s.value(overview.data) : '–'}
                  </Text>
                  <Text style={styles.small} numberOfLines={1} adjustsFontSizeToFit>{s.label}</Text>
                </View>
              </View>
            ))}
          </View>
          {overview.error !== null && <SectionError message={overview.error} onRetry={overview.reload} />}
        </View>

        <View style={styles.section}>
          <SectionHeader icon={bookIcon} title="Şu Anda Okuduklarım" action="Tümünü Gör" onPress={openReadingShelf} />
          {reading.loading && reading.data === null && <ActivityIndicator color={colors.primary} />}

          {reading.data !== null && reading.data.items.length === 0 && (
            <Text style={styles.subtitle}>Şu anda okuduğun kitap yok.</Text>
          )}

          {reading.data !== null && reading.data.items.length > 0 && (
            <View style={styles.row}>
              {reading.data.items.map((b) => {
                const percent = b.progressPercentage === null ? null : Math.round(b.progressPercentage);
                const pages = pageText(b);
                return (
                  <View key={b.id} style={styles.book}>
                    <BookCover title={b.title} uri={b.coverImageUrl} />
                    <View style={styles.bookInfo}>
                      <Text style={styles.more}>•••</Text>
                      <Text style={styles.bookTitle} numberOfLines={3}>{b.title}</Text>
                      <Text style={styles.tiny} numberOfLines={2}>{b.author}</Text>
                      {percent !== null ? (
                        <>
                          <Text style={styles.percent}>%{percent}</Text>
                          <ProgressBar percent={percent} />
                        </>
                      ) : (
                        <Text style={styles.tiny}>İlerleme bilgisi yok</Text>
                      )}
                      {pages !== null && <Text style={styles.tiny}>{pages}</Text>}
                    </View>
                  </View>
                );
              })}
              {/* Tek kitap varsa kart yarı genişlikte kalsın */}
              {reading.data.items.length === 1 && <View style={styles.flex} />}
            </View>
          )}

          {reading.error !== null && <SectionError message={reading.error} onRetry={reading.reload} />}
        </View>

        <View style={styles.section}>
          <SectionHeader
            icon={{ ios: 'target', android: 'track_changes', web: 'track_changes' }}
            title="Yıllık Okuma Hedefim"
            action={goalMissing ? 'Hedef Belirle' : 'Hedefi Düzenle'}
          />

          {goal.loading && goal.data === null && <ActivityIndicator color={colors.primary} />}

          {goal.data !== null && goal.data.targetBooks !== null && (
            <>
              <View style={styles.goalRow}>
                <Text style={styles.subtitle}>
                  <Text style={styles.goalNumber}>{goal.data.readBooksCount}</Text> / {goal.data.targetBooks} kitap
                </Text>
                <Text style={styles.subtitle}>%{Math.round(goal.data.percentage ?? 0)}</Text>
              </View>
              {/* Hedef aşılırsa yüzde 100'ün üstüne çıkabilir; çubuk 100'de durur. */}
              <ProgressBar percent={Math.min(100, goal.data.percentage ?? 0)} color={colors.secondary} />
            </>
          )}

          {goalMissing && (
            <>
              <View>
                <Text style={styles.subtitle}>{currentYear()} için henüz bir hedef belirlemedin.</Text>
                <Text style={styles.subtitle}>Bu yıl kaç kitap okumak istediğini seç.</Text>
              </View>
              <ProgressBar percent={0} color={colors.secondary} />
            </>
          )}

          {goal.error !== null && <SectionError message={goal.error} onRetry={goal.reload} />}
        </View>

        <View style={styles.row}>
          {actions.map((a) => (
            <Pressable key={a.label} style={[styles.tintCard, styles.tile]} onPress={() => (a.route ? router.push(a.route) : soon(a.label))}>
              <SymbolView name={a.icon} size={28} tintColor={a.color} />
              <Text style={styles.small} numberOfLines={1} adjustsFontSizeToFit>{a.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const shadow = { shadowColor: '#5A3A35', shadowOpacity: 0.07, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 16, gap: 16 },
  flex: { flex: 1 },
  block: { gap: 8 },
  errorBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 12, color: '#A75A5A' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  side: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 7, right: 7, width: 11, height: 11, borderRadius: 6, backgroundColor: colors.primary },
  avatar: { borderRadius: 23, backgroundColor: '#F0E1E1' },
  avatarText: { fontFamily: fonts.serif, fontSize: 22, color: colors.primary },
  brandBox: { alignItems: 'center' },
  logo: { width: 100, height: 55 },
  brand: { fontFamily: fonts.serif, fontSize: 38, color: colors.primary },
  sloganRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: -14 },
  line: { width: 42, height: 1, backgroundColor: '#BE8F98' },
  slogan: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },
  welcome: { fontFamily: fonts.serif, fontSize: 29, color: colors.primary },
  subtitle: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted },
  row: { flexDirection: 'row', gap: 8 },
  tintCard: { backgroundColor: colors.tint, borderRadius: 14, borderWidth: 1, borderColor: colors.border, ...shadow },
  stat: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 10, gap: 7 },
  number: { fontFamily: fonts.serif, fontSize: 25 },
  small: { fontFamily: fonts.sans, fontSize: 11, color: colors.text },
  section: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, padding: 12, gap: 12, ...shadow },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  heading: { flex: 1, fontFamily: fonts.serif, fontSize: 18, color: colors.primary },
  action: { fontFamily: fonts.sans, fontSize: 12, color: colors.secondary },
  book: { flex: 1, flexDirection: 'row', padding: 7, gap: 7, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  cover: { width: 64, height: 100, alignSelf: 'center', borderRadius: 6, justifyContent: 'center', padding: 4 },
  coverImage: { width: 64, height: 100, alignSelf: 'center', borderRadius: 6, backgroundColor: colors.border },
  coverText: { fontFamily: fonts.serif, fontSize: 11, color: colors.surface, textAlign: 'center' },
  bookInfo: { flex: 1, gap: 3 },
  more: { alignSelf: 'flex-end', fontSize: 9, color: colors.text },
  bookTitle: { fontFamily: fonts.bold, fontSize: 12, color: colors.text },
  tiny: { fontFamily: fonts.sans, fontSize: 10, color: colors.muted },
  percent: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  goalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  goalNumber: { fontFamily: fonts.serif, fontSize: 36, color: colors.primary },
  tile: { flex: 1, alignItems: 'center', paddingVertical: 15, paddingHorizontal: 4, gap: 8 },
});