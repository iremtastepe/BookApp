import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { Alert, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../auth/AuthContext';
import { ProgressBar } from '../../components/ProgressBar';
import { colors, fonts } from '../../theme/colors';

type Icon = SymbolViewProps['name'];

const bookIcon: Icon = { ios: 'book', android: 'menu_book', web: 'menu_book' };

// Örnek veriler: ileride backend'den gelecek
const stats: { value: number; label: string; icon: Icon; color: string }[] = [
  { value: 42, label: 'Toplam Kitap', icon: bookIcon, color: colors.primary },
  { value: 18, label: 'Okunan', icon: { ios: 'checkmark.circle', android: 'check_circle', web: 'check_circle' }, color: colors.secondary },
  { value: 21, label: 'Okunacak', icon: { ios: 'bookmark', android: 'bookmark', web: 'bookmark' }, color: colors.primary },
];

const books = [
  { id: 1, title: 'Kürk Mantolu Madonna', author: 'Sabahattin Ali', page: 114, total: 184, cover: '#0870AD' },
  { id: 2, title: '1984', author: 'George Orwell', page: 139, total: 376, cover: '#241719' },
];

const actions: { label: string; icon: Icon; color: string }[] = [
  { label: 'Kitap Ekle', icon: { ios: 'plus', android: 'add', web: 'add' }, color: colors.secondary },
  { label: 'ISBN Tara', icon: { ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }, color: colors.primary },
  { label: 'Arşiv', icon: { ios: 'archivebox', android: 'archive', web: 'archive' }, color: colors.primary },
  { label: 'İstatistikler', icon: { ios: 'chart.bar', android: 'bar_chart', web: 'bar_chart' }, color: colors.secondary },
];

const soon = (title: string) => Alert.alert(title, 'Bu özellik yakında.');

function SectionHeader({ icon, title, action }: { icon: Icon; title: string; action: string }) {
  return (
    <View style={styles.sectionHeader}>
      <SymbolView name={icon} size={22} tintColor={colors.primary} />
      <Text style={styles.heading} numberOfLines={1} adjustsFontSizeToFit>{title}</Text>
      <Pressable onPress={() => soon(action)} hitSlop={10}>
        <Text style={styles.action}>{action} →</Text>
      </Pressable>
    </View>
  );
}

export default function HomeScreen() {
  const { user } = useAuth();

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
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

        <View style={styles.row}>
          {stats.map((s) => (
            <View key={s.label} style={[styles.tintCard, styles.stat]}>
              <SymbolView name={s.icon} size={26} tintColor={s.color} />
              <View style={styles.flex}>
                <Text style={[styles.number, { color: s.color }]}>{s.value}</Text>
                <Text style={styles.small} numberOfLines={1} adjustsFontSizeToFit>{s.label}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <SectionHeader icon={bookIcon} title="Şu Anda Okuduklarım" action="Tümünü Gör" />
          <View style={styles.row}>
            {books.map((b) => {
              const percent = Math.round((b.page / b.total) * 100);
              return (
                <View key={b.id} style={styles.book}>
                  <View style={[styles.cover, { backgroundColor: b.cover }]}>
                    <Text style={styles.coverText}>{b.title}</Text>
                  </View>
                  <View style={styles.bookInfo}>
                    <Text style={styles.more}>•••</Text>
                    <Text style={styles.bookTitle} numberOfLines={3}>{b.title}</Text>
                    <Text style={styles.tiny} numberOfLines={2}>{b.author}</Text>
                    <Text style={styles.percent}>%{percent}</Text>
                    <ProgressBar percent={percent} />
                    <Text style={styles.tiny}>{b.page} / {b.total} sayfa</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeader icon={{ ios: 'target', android: 'track_changes', web: 'track_changes' }} title="Yıllık Okuma Hedefim" action="Hedefi Düzenle" />
          <View style={styles.goalRow}>
            <Text style={styles.subtitle}><Text style={styles.goalNumber}>30</Text> / 50 kitap</Text>
            <Text style={styles.subtitle}>%60</Text>
          </View>
          <ProgressBar percent={60} color={colors.secondary} />
        </View>

        <View style={styles.row}>
          {actions.map((a) => (
            <Pressable key={a.label} style={[styles.tintCard, styles.tile]} onPress={() => soon(a.label)}>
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