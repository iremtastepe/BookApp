// Arşiv: kitaplıktan arşive kaldırılan kitaplar. Ana Sayfa'daki "Arşiv" kısayolundan açılır.
// Kitaba dokununca yönetim ekranı açılır; oradaki "Arşivden Çıkar" ile kitap kitaplığa geri döner.

import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { fetchArchivedBooks } from '../api/library';
import { UserBookDto } from '../api/types';
import { AppButton } from '../components/AppButton';
import { BackButton } from '../components/BackButton';
import { BookListItem } from '../components/library/BookListItem';
import { useLoad } from '../hooks/useLoad';
import { colors, fonts } from '../theme/colors';
import { titleSizes } from '../theme/tokens';

const openBook = (book: UserBookDto) => router.push({ pathname: '/library-book', params: { id: String(book.id) } });

export default function ArchiveScreen() {
  const list = useLoad(fetchArchivedBooks);
  const [refreshing, setRefreshing] = useState(false);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  async function handleRefresh() {
    setRefreshing(true);
    await list.reload();
    setRefreshing(false);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      {/* Baslik Istatistikler ekraniyla ayni: geri dugmesi + buyuk ekran basligi + kisa aciklama */}
      <View style={styles.header}>
        <BackButton onPress={goBack} />
        <View style={styles.headerText}>
          <Text style={styles.title}>Arşiv</Text>
          <Text style={styles.subtitle}>Kitaplığından kaldırdığın kitaplar.</Text>
        </View>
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
      ) : (
        <FlatList
          data={list.data ?? []}
          keyExtractor={(book) => String(book.id)}
          renderItem={({ item }) => <BookListItem book={item} onPress={openBook} />}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
          ListHeaderComponent={
            (list.data?.length ?? 0) > 0 ? (
              <Text style={styles.hint}>Geri almak istediğin kitaba dokun, ardından “Arşivden Çıkar”ı seç.</Text>
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Arşivin boş</Text>
              <Text style={styles.centerText}>Kitap ekranındaki “Arşive Kaldır” ile kaldırdığın kitaplar burada durur.</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingTop: 8 },
  headerText: { flex: 1 },
  title: { ...titleSizes.screenTitle, color: colors.primary },
  subtitle: { fontFamily: fonts.italic, fontSize: 13, color: colors.muted },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  centerText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.muted, textAlign: 'center' },
  wide: { alignSelf: 'stretch', marginTop: 16 },
  content: { padding: 16, paddingBottom: 32, gap: 10, flexGrow: 1 },
  hint: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginBottom: 4 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 8 },
  emptyTitle: { fontFamily: fonts.serifBold, fontSize: 26, color: colors.primary },
});
