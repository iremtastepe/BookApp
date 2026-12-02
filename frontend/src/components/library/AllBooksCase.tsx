import { StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts, wood } from '../../theme/colors';
import { statusInfo } from './bookInfo';
import { ShelfRows } from './ShelfRows';

const FRAME = 6;
const legend = Object.values(ReadingStatus);

type Props = {
  books: UserBookDto[];
  width: number; // kitapligin dis genisligi
  onPressBook: (book: UserBookDto) => void;
};

// "Tüm Kitaplarım" raf gorunumu: ustte renk aciklamasi, altinda tum durumlarin yan yana durdugu tek kitaplik.
export function AllBooksCase({ books, width, onPressBook }: Props) {
  return (
    <View style={styles.wrapper}>
      <View style={styles.legend}>
        {legend.map((status) => {
          const info = statusInfo(status);
          return (
            <View key={status} style={styles.legendItem}>
              <View style={[styles.swatch, { backgroundColor: info.accent }]} />
              <Text style={styles.legendText}>{info.label}</Text>
            </View>
          );
        })}
      </View>

      <View style={styles.frame}>
        <ShelfRows shelf="all" books={books} width={width - FRAME * 2} onPressBook={onPressBook} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 10 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 6 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  swatch: { width: 14, height: 5, borderRadius: 2 },
  legendText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  frame: { borderWidth: FRAME, borderColor: wood.front, borderRadius: 12, backgroundColor: wood.back },
});
