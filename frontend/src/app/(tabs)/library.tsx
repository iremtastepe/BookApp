import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  allBooksByFilter,
  fillMissingCovers,
  FilterKey,
  filterOption,
  LibraryFilters,
  ShelfKey,
  shelves,
  SortKey,
  toFilterKey,
} from '../../api/library';
import { UserBookDto } from '../../api/types';
import { LibrarySection } from '../../components/library/LibrarySection';
import { LibraryArea, LibraryToolbar } from '../../components/library/LibraryToolbar';
import { ShelfView } from '../../components/library/shelf/ShelfView';
import { useBookcaseTheme } from '../../hooks/useBookcaseTheme';
import { useLibraryShelf } from '../../hooks/useLibraryShelf';
import { useLibraryViewMode } from '../../hooks/useLibraryViewMode';
import { colors, fonts } from '../../theme/colors';

const SCREEN_PADDING = 16;
// Aramada her tuşta istek atılmasın diye yazma bittikten sonra beklenen süre.
const SEARCH_DELAY_MS = 350;

// Uygulama açık kaldığı sürece bir kez: kitaplıktaki kapaksız kitaplara sunucuda kapak aranır (sessizce).
let coverFillStarted = false;

// Kitaplığım: varsayılan olarak bütün kitaplar tek kitaplıkta; "Raflara ayır" ile her okuma durumu kendi
// rafında. Durum filtresi seçilince yalnızca o durumun kitapları gösterilir. Kitaplık rengi kullanıcının seçimidir. Raf, vitrin veya liste görünümünde açılır; filtre / arama /
// sıralama seçimleri ortaktır. Kitaba dokununca yönetim ekranı açılır.
// Başka ekrandan belirli bir rafla açmak için: /library?status=reading&at=<zaman>
export default function LibraryScreen() {
  const params = useLocalSearchParams<{ status?: string; at?: string }>();
  const { width: windowWidth } = useWindowDimensions();
  const { mode, changeMode } = useLibraryViewMode();
  const { theme: woodTheme, changeTheme: changeWoodTheme } = useBookcaseTheme();

  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortKey>('newest');
  const [area, setArea] = useState<LibraryArea>('all');
  const [filter, setFilter] = useState<FilterKey>(() => toFilterKey(params.status));

  // Ana Sayfa'daki "Tümünü Gör" ile gelindiğinde istenen filtre seçilir ve arama temizlenir.
  // `at` her dokunuşta değişir, böylece aynı bağlantıya ikinci kez basmak da çalışır.
  const [seenAt, setSeenAt] = useState(params.at);
  if (params.at !== seenAt) {
    setSeenAt(params.at);
    setArea('shelves');
    setFilter(toFilterKey(params.status));
    setQuery('');
    setSearch('');
  }

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  const favoritesOnly = filter === 'favorites';
  const shown = (key: ShelfKey) => area === 'shelves' && filterOption(filter).shelves.includes(key);

  const filters: LibraryFilters = { search, favoritesOnly, sort };
  const byKey = {
    unread: useLibraryShelf(shelves.unread, filters, shown('unread')),
    reading: useLibraryShelf(shelves.reading, filters, shown('reading')),
    nextUp: useLibraryShelf(shelves.nextUp, filters, shown('nextUp')),
    read: useLibraryShelf(shelves.read, filters, shown('read')),
    dnf: useLibraryShelf(shelves.dnf, filters, shown('dnf')),
  };
  const everything = useLibraryShelf(allBooksByFilter[filter], filters, area === 'all');

  const active = area === 'all' ? [everything] : filterOption(filter).shelves.filter(shown).map((key) => byKey[key]);
  // Raflarım'da boş raf, durum filtresi seçiliyken de görünür; arama ve favorilerde sonuçsuz raflar gizlenir.
  const hideEmpty = search !== '' || favoritesOnly || (area === 'all' && filter !== 'all');
  const visible = hideEmpty
    ? active.filter((shelf) => shelf.items === null || shelf.items.length > 0 || shelf.error !== null)
    : active;
  const nothingFound = hideEmpty && visible.length === 0;
  // Ustteki kitap sayisi: gorunen raflarin toplami (hepsi yuklenene kadar gosterilmez).
  const count = active.every((shelf) => shelf.items !== null) ? active.reduce((sum, shelf) => sum + shelf.total, 0) : null;

  // Kapak araması bitince görünen raflar yeniden yüklenir (bulunan kapaklar görünsün).
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  });
  useEffect(() => {
    if (coverFillStarted) return;
    coverFillStarted = true;
    fillMissingCovers()
      .then(({ found }) => {
        if (found > 0) void Promise.all(activeRef.current.map((shelf) => shelf.reload()));
      })
      .catch(() => {
        coverFillStarted = false; // sonraki açılışta yeniden denenir
      });
  }, []);

  const [refreshing, setRefreshing] = useState(false);
  async function handleRefresh() {
    setRefreshing(true);
    await Promise.all(active.map((shelf) => shelf.reload()));
    setRefreshing(false);
  }

  const openAdd = () => router.push('/add-book');
  const openScan = () => router.push('/scan-isbn');
  const openArchive = () => router.push('/archive');

  function clearFilters() {
    setQuery('');
    setSearch('');
    setFilter('all');
  }

  const openBook = (book: UserBookDto) => router.push({ pathname: '/library-book', params: { id: String(book.id) } });

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}>
        <LibraryToolbar
          mode={mode}
          onModeChange={changeMode}
          count={count}
          query={query}
          onQueryChange={setQuery}
          filter={filter}
          onFilterChange={setFilter}
          sort={sort}
          onSortChange={setSort}
          area={area}
          onAreaChange={setArea}
          woodTheme={woodTheme}
          onWoodThemeChange={changeWoodTheme}
          onAdd={openAdd}
          onScan={openScan}
          onArchive={openArchive}
        />

        {mode === null ? (
          <ActivityIndicator color={colors.primary} />
        ) : nothingFound ? (
          <View style={styles.noResult}>
            <Text style={styles.noResultTitle}>Sonuç bulunamadı</Text>
            <Text style={styles.noResultText}>
              {search !== ''
                ? `"${search}" için eşleşen kitap yok.`
                : favoritesOnly
                  ? 'Okuduğun kitaplar arasında favorin yok.'
                  : 'Bu filtrede kitap yok.'}
            </Text>
            <Text style={styles.link} onPress={clearFilters} accessibilityRole="button">
              Filtreleri temizle
            </Text>
          </View>
        ) : mode === 'shelf' ? (
          <View style={styles.fullBleed}>
            <ShelfView
              area={area}
              shelves={visible}
              width={windowWidth}
              theme={woodTheme}
              onPressBook={openBook}
              onAdd={openAdd}
              onOpenShelf={setFilter}
            />
          </View>
        ) : (
          visible.map((shelf) => (
            <LibrarySection
              key={shelf.definition.key}
              shelf={shelf}
              mode={mode}
              width={windowWidth - SCREEN_PADDING * 2}
              onPressBook={openBook}
              onAdd={openAdd}
            />
          ))
        )}
      </ScrollView>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: SCREEN_PADDING, paddingBottom: 32, gap: 18 },
  // Raf gorunumunde dolap ekranin iki kenarina kadar uzanir.
  fullBleed: { marginHorizontal: -SCREEN_PADDING },
  noResult: { alignItems: 'center', gap: 8, paddingVertical: 40, paddingHorizontal: 12 },
  noResultTitle: { fontFamily: fonts.serif, fontSize: 25, color: colors.primary },
  noResultText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary, textDecorationLine: 'underline', padding: 6 },
});
