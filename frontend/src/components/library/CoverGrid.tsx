import { SymbolView } from 'expo-symbols';
import { LinearGradient } from 'expo-linear-gradient';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { fonts } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { BookCover } from '../BookCover';
import { bookLabel, isActiveFavorite, statusInfo } from './bookInfo';

const COLUMNS = 3;
const GAP = 14;

type Props = { books: UserBookDto[]; width: number; onPressBook: (book: UserBookDto) => void };

// Vitrin: kapaklarin one ciktigi uc sutunlu sergi. Kapagi olan kitaplari hizla bulmak icin.
export function CoverGrid({ books, width, onPressBook }: Props) {
  const tileWidth = Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS);
  return (
    <View style={styles.grid}>
      {books.map((book) => (
        <CoverTile key={book.id} book={book} width={tileWidth} onPress={onPressBook} />
      ))}
    </View>
  );
}

const CoverTile = memo(function CoverTile({
  book,
  width,
  onPress,
}: {
  book: UserBookDto;
  width: number;
  onPress: (book: UserBookDto) => void;
}) {
  const height = Math.round(width * 1.5);
  const status = statusInfo(book.status);
  const progress =
    book.status === ReadingStatus.Reading && book.progressPercentage !== null
      ? Math.max(0, Math.min(100, Math.round(book.progressPercentage)))
      : null;

  return (
    <Pressable
      onPress={() => onPress(book)}
      accessibilityRole="button"
      accessibilityLabel={bookLabel(book)}
      style={({ pressed }) => [{ width }, styles.tile, pressed && styles.pressed]}>
      <View style={styles.coverShadow}>
        {/* sayfa kenarlari: kapagin arkasinda iki ince kagit katmani */}
        <View style={[styles.page, { height: height - 4, right: -3, top: 2 }]} />
        <View style={[styles.page, { height: height - 8, right: -5, top: 4, opacity: 0.7 }]} />
        <BookCover title={book.title} uri={book.coverImageUrl} width={width} height={height} radius={3} fontSize={11} />
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.32)', 'rgba(255,255,255,0.16)', 'rgba(0,0,0,0)']}
          locations={[0, 0.05, 0.12]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[StyleSheet.absoluteFill, { borderRadius: 3 }]}
        />
        {isActiveFavorite(book) ? (
          <View style={styles.badge}>
            <SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={11} tintColor={palette.paper} />
          </View>
        ) : null}
        {/* durum: kapagin altinda kurdele seridi */}
        <View style={[styles.statusRibbon, { backgroundColor: status.accent }]} />
      </View>

      {progress !== null ? (
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${progress}%` }]} />
        </View>
      ) : null}
      <Text style={styles.title} numberOfLines={2}>
        {book.title}
      </Text>
      <Text style={styles.author} numberOfLines={1}>
        {book.author}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: GAP, rowGap: 22 },
  tile: { gap: 6 },
  pressed: { transform: [{ scale: 0.97 }] },
  coverShadow: {
    borderRadius: 3,
    shadowColor: '#2A1408',
    shadowOpacity: 0.22,
    shadowRadius: 8,
    shadowOffset: { width: 2, height: 5 },
    elevation: 4,
  },
  page: { position: 'absolute', left: 6, backgroundColor: '#F2E8D8', borderRadius: 2, borderWidth: StyleSheet.hairlineWidth, borderColor: '#D9C7AE' },
  badge: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.bordeaux,
    borderWidth: 1,
    borderColor: woodTones.gilt,
  },
  statusRibbon: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 4, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  track: { height: 3, borderRadius: 2, backgroundColor: 'rgba(74,11,26,0.14)', overflow: 'hidden', marginTop: 2 },
  fill: { height: 3, backgroundColor: palette.bordeaux },
  // lineHeight bilerek verilmedi: serif yazi tipinde dar satir yuksekligi Turkce harflerin ustunu keser.
  title: { fontFamily: fonts.serifBold, fontSize: 15, color: palette.ink },
  author: { fontFamily: fonts.sans, fontSize: 11, color: palette.inkMuted, marginTop: -4 },
});
