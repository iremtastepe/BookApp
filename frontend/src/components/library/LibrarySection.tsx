import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { LibraryShelfState } from '../../hooks/useLibraryShelf';
import { LibraryViewMode } from '../../hooks/useLibraryViewMode';
import { colors, fonts, wood } from '../../theme/colors';
import { AllBooksCase } from './AllBooksCase';
import { BookListItem } from './BookListItem';
import { EmptyShelf } from './EmptyShelf';
import { ShelfRows } from './ShelfRows';

type Props = {
  shelf: LibraryShelfState;
  mode: LibraryViewMode;
  width: number;
  onPressBook: (book: UserBookDto) => void;
  onAdd: () => void;
};

// Basligi, sayisi, yukleme / hata / bos durumu ve "daha fazla" dugmesiyle tek bir kitaplik bolumu.
// Raf ve liste gorunumu ayni veriyi kullanir; yalnizca kitaplarin cizimi degisir.
export function LibrarySection({ shelf, mode, width, onPressBook, onAdd }: Props) {
  const { definition, items, total } = shelf;
  // "Okumadım" rafında sıradaki kitaplar ayraçla ayrılır; açıklaması rafın altında yazar.
  const showNextUpNote =
    mode === 'shelf' && definition.key === 'unread' && !!items?.some((book) => book.status === ReadingStatus.NextUp);

  return (
    <View style={styles.section}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          {definition.title}
        </Text>
        {items !== null ? <Text style={styles.count}>{total} kitap</Text> : null}
      </View>

      {items === null && shelf.loading ? <ActivityIndicator color={colors.primary} /> : null}

      {items !== null ? (
        <View style={shelf.stale && styles.stale}>
          {items.length === 0 ? (
            mode === 'shelf' ? (
              <EmptyShelf text={definition.emptyText} onAdd={onAdd} />
            ) : (
              <View style={styles.emptyCard}>
                <Text style={styles.emptyText}>{definition.emptyText}</Text>
                <Text style={styles.link} onPress={onAdd} accessibilityRole="button">
                  Kitap ekle
                </Text>
              </View>
            )
          ) : mode === 'shelf' && definition.key === 'all' ? (
            <AllBooksCase books={items} width={width} onPressBook={onPressBook} />
          ) : mode === 'shelf' ? (
            <ShelfRows shelf={definition.key} books={items} width={width} onPressBook={onPressBook} />
          ) : (
            <View style={styles.list}>
              {items.map((book) => (
                <BookListItem key={book.id} book={book} onPress={onPressBook} />
              ))}
            </View>
          )}
        </View>
      ) : null}

      {showNextUpNote ? (
        <View style={styles.note}>
          <View style={styles.ribbon} />
          <Text style={styles.noteText}>Ayraçlı kitaplar: Sıradakiler</Text>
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
        <Pressable
          style={styles.more}
          onPress={shelf.loadMore}
          disabled={shelf.loading}
          accessibilityRole="button">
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
  section: { gap: 10 },
  header: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: fonts.serif, fontSize: 21, color: colors.primary },
  count: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  stale: { opacity: 0.5 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ribbon: { width: 7, height: 14, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, backgroundColor: wood.gilt },
  noteText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  list: { gap: 10 },
  emptyCard: {
    alignItems: 'center',
    gap: 8,
    padding: 18,
    borderRadius: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#BE8F98',
    backgroundColor: colors.tint,
  },
  emptyText: { fontFamily: fonts.italic, fontSize: 14, color: colors.text, textAlign: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary, textDecorationLine: 'underline' },
  errorBox: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  errorText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: '#A75A5A' },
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
