// Profil: hesap bilgileri, kisa okuma ozeti, hesap ayarlari (kullanici adi, e-posta, sifre),
// cikis ve hesabi kalici silme.

import { router } from 'expo-router';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchAccount, memberSince } from '../../api/account';
import { fetchOverview } from '../../api/home';
import { useAuth } from '../../auth/AuthContext';
import { Confirmation, ConfirmDialog } from '../../components/book/ConfirmDialog';
import { useLoad } from '../../hooks/useLoad';
import { colors, fonts } from '../../theme/colors';
import { palette, titleSizes, woodTones } from '../../theme/tokens';

type Icon = SymbolViewProps['name'];

const icons = {
  person: { ios: 'person', android: 'person', web: 'person' },
  mail: { ios: 'envelope', android: 'mail', web: 'mail' },
  lock: { ios: 'lock', android: 'lock', web: 'lock' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
} satisfies Record<string, Icon>;

const editAccount = (mode: 'username' | 'email' | 'password') => router.push({ pathname: '/account-edit', params: { mode } });

export default function ProfileScreen() {
  const { user, signOut } = useAuth();
  const account = useLoad(fetchAccount);
  const overview = useLoad(fetchOverview);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);

  const username = user?.username ?? '';
  const since = account.data ? memberSince(account.data.createdAt) : '';
  const stats = overview.data;

  function askSignOut() {
    setConfirmation({
      title: 'Çıkış yapılsın mı?',
      lines: ['Kitapların ve hedeflerin hesabında kalır; tekrar giriş yaptığında hepsi burada olur.'],
      confirmLabel: 'Çıkış Yap',
      onConfirm: () => void signOut(),
    });
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle} accessibilityRole="header">
          Profil
        </Text>

        {/* Kimlik karti */}
        <View style={styles.hero}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(username || '?').charAt(0).toLocaleUpperCase('tr-TR')}</Text>
          </View>
          <View style={styles.heroText}>
            <Text style={styles.username} numberOfLines={1} adjustsFontSizeToFit>
              {username}
            </Text>
            <Text style={styles.email} numberOfLines={1}>
              {user?.email}
            </Text>
            {since ? (
              <View style={styles.sinceRow}>
                <View style={styles.rule} />
                <Text style={styles.since}>Lunera üyesi · {since}</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Kisa okuma ozeti (tum zamanlar) */}
        <View style={styles.statsRow}>
          <Stat value={stats?.totalBooks} label="Kitap" />
          <View style={styles.statDivider} />
          <Stat value={stats?.readCount} label="Okunan" />
          <View style={styles.statDivider} />
          <Stat value={stats?.favoriteCount} label="Favori" />
        </View>

        <Section title="Hesap">
          <Row icon={icons.person} label="Kullanıcı adı" value={username} onPress={() => editAccount('username')} />
          <Row icon={icons.mail} label="E-posta" value={user?.email} onPress={() => editAccount('email')} />
          <Row icon={icons.lock} label="Şifre değiştir" onPress={() => editAccount('password')} last />
        </Section>

        <Pressable
          onPress={askSignOut}
          accessibilityRole="button"
          style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}>
          <SymbolView name={icons.logout} size={19} tintColor={colors.primary} />
          <Text style={styles.signOutText}>Çıkış Yap</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/delete-account')}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => [styles.delete, pressed && styles.pressed]}>
          <SymbolView name={icons.trash} size={15} tintColor={palette.danger} />
          <Text style={styles.deleteText}>Hesabımı kalıcı olarak sil</Text>
        </Pressable>
      </ScrollView>

      <ConfirmDialog request={confirmation} onClose={() => setConfirmation(null)} />
    </SafeAreaView>
  );
}

function Stat({ value, label }: { value: number | undefined; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value ?? '–'}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

// Ayar satiri: ikon, etiket, sagda deger ve (dokunulabiliyorsa) ok.
function Row({ icon, label, value, onPress, last }: { icon: Icon; label: string; value?: string; onPress?: () => void; last?: boolean }) {
  const body = (
    <>
      <View style={styles.rowIcon}>
        <SymbolView name={icon} size={17} tintColor={colors.primary} />
      </View>
      <Text style={styles.rowLabel}>{label}</Text>
      {value ? (
        <Text style={styles.rowValue} numberOfLines={1}>
          {value}
        </Text>
      ) : (
        <View style={styles.flex} />
      )}
      {onPress ? <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={14} tintColor={colors.muted} /> : null}
    </>
  );

  if (!onPress) {
    return <View style={[styles.row, !last && styles.rowBorder]}>{body}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      style={({ pressed }) => [styles.row, !last && styles.rowBorder, pressed && styles.rowPressed]}>
      {body}
    </Pressable>
  );
}

const shadow = { shadowColor: '#5A3A35', shadowOpacity: 0.06, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 };

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: 20, paddingBottom: 40, gap: 18 },
  flex: { flex: 1 },
  pressed: { opacity: 0.7 },
  screenTitle: { ...titleSizes.screenTitle, color: colors.primary },

  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 18,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadow,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.primaryTint,
    borderWidth: 2,
    borderColor: woodTones.gilt,
  },
  avatarText: { fontFamily: fonts.serifBold, fontSize: 36, color: colors.primary },
  heroText: { flex: 1, minWidth: 0, gap: 2 },
  username: { fontFamily: fonts.serifBold, fontSize: 28, color: colors.primary },
  email: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted },
  sinceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  rule: { width: 16, height: 1.5, borderRadius: 1, backgroundColor: woodTones.gilt },
  since: { fontFamily: fonts.italic, fontSize: 12, color: colors.muted },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: palette.cream,
  },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  statValue: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.primary },
  statLabel: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  statDivider: { width: 1, height: 30, backgroundColor: colors.border },

  section: { gap: 8 },
  sectionTitle: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 0.8, color: colors.muted, textTransform: 'uppercase', marginLeft: 4 },
  card: { borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', ...shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 14 },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: colors.border },
  rowPressed: { backgroundColor: palette.cream },
  rowIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.primaryTint },
  rowLabel: { fontFamily: fonts.sans, fontSize: 15, color: colors.text },
  rowValue: { flex: 1, textAlign: 'right', fontFamily: fonts.sans, fontSize: 14, color: colors.muted },

  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 52,
    marginTop: 4,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  signOutText: { fontFamily: fonts.serifBold, fontSize: 20, color: colors.primary },
  delete: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 6 },
  deleteText: { fontFamily: fonts.sans, fontSize: 14, color: palette.danger },
});
