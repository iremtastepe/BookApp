// İlerlemen > Başarılar. SIMDILIK YALNIZCA TASARIM: gercek bir basari/rozet sistemi ve backend baglantisi yok.
// Asagidaki rozetler ve kilometre taslari ornektir; hepsi "kilitli" gorunur, hicbir veri kaydedilmez.

import { SymbolView } from 'expo-symbols';
import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { Laurel } from '../stats/Decor';
import { Card, CardHeader, Icon } from '../goals/parts';

type Badge = { title: string; text: string; icon: Icon };

// Ornek rozetler (ileride gercek ilerlemeyle acilacak).
const BADGES: Badge[] = [
  { title: 'İlk Sayfa', text: 'İlk kitabını bitir', icon: { ios: 'book', android: 'menu_book', web: 'menu_book' } },
  { title: 'Kitap Kurdu', text: '10 kitap bitir', icon: { ios: 'books.vertical', android: 'library_books', web: 'library_books' } },
  { title: 'Hedef Avcısı', text: 'Yıllık hedefini tamamla', icon: { ios: 'target', android: 'track_changes', web: 'track_changes' } },
  { title: 'Seri Okur', text: '7 gün üst üste oku', icon: { ios: 'flame', android: 'local_fire_department', web: 'local_fire_department' } },
  { title: 'Tür Gezgini', text: '5 farklı türden oku', icon: { ios: 'square.stack', android: 'layers', web: 'layers' } },
  { title: 'Eleştirmen', text: '20 kitaba puan ver', icon: { ios: 'star', android: 'star_border', web: 'star_border' } },
];

// Ornek kilometre taslari.
const MILESTONES = [
  { count: 1, label: 'İlk kitap' },
  { count: 10, label: '10 kitap' },
  { count: 25, label: '25 kitap' },
  { count: 50, label: '50 kitap' },
  { count: 100, label: '100 kitap' },
];

export function AchievementsPage({ header }: { header: ReactNode }) {
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      {header}

      <View style={styles.hero}>
        <View style={styles.heroDecor} pointerEvents="none">
          <Laurel width={110} />
        </View>
        <Text style={styles.heroTitle}>Başarılar yakında</Text>
        <Text style={styles.heroText}>
          Okudukça rozetler kazanacak, kilometre taşlarını ve tamamladığın hedefleri burada göreceksin.
        </Text>
        <View style={styles.pill}>
          <Text style={styles.pillText}>Örnek görünüm</Text>
        </View>
      </View>

      <Card>
        <CardHeader icon={{ ios: 'rosette', android: 'military_tech', web: 'military_tech' }} title="Rozetler" />
        <View style={styles.grid}>
          {BADGES.map((badge) => (
            <View key={badge.title} style={styles.badge} accessibilityLabel={`${badge.title}: ${badge.text}. Henüz kazanılmadı.`}>
              <View style={styles.medal}>
                <SymbolView name={badge.icon} size={24} tintColor={woodTones.brassDark} />
                <View style={styles.lock}>
                  <SymbolView name={{ ios: 'lock.fill', android: 'lock', web: 'lock' }} size={10} tintColor={palette.paper} />
                </View>
              </View>
              <Text style={styles.badgeTitle} numberOfLines={1} adjustsFontSizeToFit>
                {badge.title}
              </Text>
              <Text style={styles.badgeText} numberOfLines={2}>
                {badge.text}
              </Text>
            </View>
          ))}
        </View>
      </Card>

      <Card>
        <CardHeader icon={{ ios: 'flag', android: 'flag', web: 'flag' }} title="Kilometre Taşları" />
        <View style={styles.track}>
          <View style={styles.trackLine} />
          {MILESTONES.map((m) => (
            <View key={m.count} style={styles.milestone}>
              <View style={styles.milestoneDot}>
                <Text style={styles.milestoneCount}>{m.count}</Text>
              </View>
              <Text style={styles.milestoneLabel} numberOfLines={1} adjustsFontSizeToFit>
                {m.label}
              </Text>
            </View>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28, gap: 14 },

  hero: {
    padding: 18,
    gap: 6,
    borderRadius: 20,
    backgroundColor: palette.blush,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  heroDecor: { position: 'absolute', right: -10, top: 6, opacity: 0.5 },
  heroTitle: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.primary },
  heroText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.text, paddingRight: 70 },
  pill: { alignSelf: 'flex-start', marginTop: 4, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: palette.paper },
  pillText: { fontFamily: fonts.italic, fontSize: 11, color: colors.muted },

  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16 },
  badge: { width: '33.33%', alignItems: 'center', gap: 4, paddingHorizontal: 4 },
  medal: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.cream,
    borderWidth: 2,
    borderColor: woodTones.brassLight,
    opacity: 0.85,
  },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.rose,
  },
  badgeTitle: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  badgeText: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 15, color: colors.muted, textAlign: 'center' },

  track: { flexDirection: 'row', justifyContent: 'space-between' },
  trackLine: { position: 'absolute', left: 20, right: 20, top: 19, height: 2, backgroundColor: colors.border },
  milestone: { alignItems: 'center', gap: 6, width: 58 },
  milestoneDot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: palette.rose,
  },
  milestoneCount: { fontFamily: fonts.serifBold, fontSize: 16, color: colors.primary },
  milestoneLabel: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted },
});
