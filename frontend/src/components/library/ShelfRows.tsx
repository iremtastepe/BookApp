import { StyleSheet, View } from 'react-native';

import { ShelfDefinition } from '../../api/library';
import { UserBookDto } from '../../api/types';
import { packRows, spineStyle } from '../../utils/bookshelf';
import { BookSpine } from './BookSpine';
import { PLANK_PADDING, ShelfPlank } from './ShelfPlank';

const SPINE_GAP = 2;

type Props = {
  shelf: ShelfDefinition['key'];
  books: UserBookDto[];
  width: number; // rafin dis genisligi
  onPressBook: (book: UserBookDto) => void;
};

// Bir rafin kitaplari. Sira dolunca altina yeni bir ahsap sira eklenir (yana kaydirma yok).
// Butun raflarda (Okuyorum dahil) kitaplar dik durur ve sirtlari gorunur.
// "Tüm Kitaplarım" kitapliginda (all) sirtlarin altinda durum seridi vardir.
export function ShelfRows({ shelf, books, width, onPressBook }: Props) {
  const available = width - PLANK_PADDING * 2;
  const marked = shelf === 'all';
  const spines = books.map((book) => ({ book, look: spineStyle(book.bookId, book.pageCount) }));

  return (
    <View style={!marked && styles.rows}>
      {packRows(spines, (spine) => spine.look.width, available, SPINE_GAP).map((row) => (
        <ShelfPlank key={row[0].book.id} gap={SPINE_GAP}>
          {row.map((spine) => (
            <BookSpine key={spine.book.id} book={spine.book} look={spine.look} showStatus={marked} onPress={onPressBook} />
          ))}
        </ShelfPlank>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: 10 },
});
