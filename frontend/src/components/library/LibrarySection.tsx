import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { UserBookDto } from '../../api/types';
import { LibraryShelfState } from '../../hooks/useLibraryShelf';
import { colors, fonts } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { BookListItem } from './BookListItem';
import { CoverGrid } from './CoverGrid';

type Props = {
  shelf: LibraryShelfState;
  mode: 'grid' | 'list';
  width: number;
  onPressBook: (book: UserBookDto) => void;
  onAdd: () => void;
};

// Vitrin ve liste gorunumunde tek bir bolum: baslik, sayi, yukleme / hata / bos durumu ve "daha fazla".
// (Raf gorunumu ShelfView'dadir.)
export function LibrarySection({ shelf, mode, width, onPressBook, onAdd }: Props) {
  const { definition, items, total } = shelf;

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <View style={styles.ornament} />
        <Text style={styles.title} accessibilityRole="header">
          {definition.title}
        </Text>
        {items !== null ? <Text style={styles.count}>{total} kitap</Text> : null}
      </View>

      {items === null && shelf.loading ? <ActivityIndicator color={colors.primary} /> : null}

      {items !== null ? (
        <View style={shelf.stale && styles.stale}>
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>{definition.emptyText}</Text>
              <Pressable onPress={onAdd} accessibilityRole="button" hitSlop={8} style={styles.addButton}>
                <Text style={styles.addText}>Kitap ekle</Text>
              </Pressable>
            </View>
          ) : mode === 'grid' ? (
            <CoverGrid books={items} width={width} onPressBook={onPressBook} />
          ) : (
            <View style={styles.list}>
              {items.map((book) => (
                <BookListItem key={book.id} book={book} onPress={onPressBook} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {shelf.error !== null ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{shelf.error}</Text>
          <Pressable onPress={() => void shelf.reload()} hitSlop={10} accessibilityRole="button">
            <Text style={styles.link}>Tekrar dene</Text>
          </Pressable>
        </View>
      ) : null}

      {shelf.hasMore ? (
        <Pressable style={styles.more} onPress={shelf.loadMore} disabled={shelf.loading} accessibilityRole="button">
          {shelf.loading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <Text style={styles.moreText}>Daha fazla göster ({total - (items?.length ?? 0)})</Text>
          )}
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 14 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  ornament: { width: 18, height: 2, borderRadius: 1, backgroundColor: woodTones.gilt },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 24, color: colors.primary },
  count: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  stale: { opacity: 0.5 },
  list: { gap: 10 },
  emptyCard: {
    alignItems: 'center',
    gap: 10,
    padding: 20,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: palette.rose,
    backgroundColor: colors.tint,
  },
  emptyText: { fontFamily: fonts.italic, fontSize: 14, color: colors.text, textAlign: 'center' },
  addButton: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, backgroundColor: palette.bordeaux },
  addText: { fontFamily: fonts.bold, fontSize: 13, color: palette.paper },
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary, textDecorationLine: 'underline' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: palette.danger },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  moreText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
});
