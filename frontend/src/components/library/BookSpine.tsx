import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts, wood } from '../../theme/colors';
import { SpineStyle } from '../../utils/bookshelf';
import { bookLabel, isActiveFavorite, statusInfo } from './bookInfo';

// Basligin iki satira sigabilecegi en dar sirt.
const TWO_LINE_WIDTH = 40;
// Yaldizli seritler icin ustte ve altta birakilan bosluk (toplam).
const TITLE_MARGIN = 38;

type Props = {
  book: UserBookDto;
  look: SpineStyle;
  // "Tüm Kitaplarım": kitabin altinda ince durum renk seridi.
  showStatus?: boolean;
  onPress: (book: UserBookDto) => void;
};

// Rafta duran tek kitabin sirti. Baslik asagidan yukari dogru yazilir.
export function BookSpine({ book, look, showStatus = false, onPress }: Props) {
  const { width, height, background, text } = look;

  const spine = (
    <Pressable
      onPress={() => onPress(book)}
      accessibilityRole="button"
      accessibilityLabel={bookLabel(book)}
      style={({ pressed }) => [
        styles.spine,
        { width, height, backgroundColor: background },
        pressed && styles.pressed,
      ]}>
      <View style={[styles.band, styles.bandTop]} />
      <View style={[styles.band, styles.bandBottom]} />

      <View style={[styles.titleBox, { width: height - TITLE_MARGIN, height: width - 4 }]}>
        <Text
          style={[styles.title, { color: text }]}
          numberOfLines={width >= TWO_LINE_WIDTH ? 2 : 1}
          allowFontScaling={false}>
          {book.title}
        </Text>
      </View>

      {book.status === ReadingStatus.NextUp ? <View style={styles.bookmark} /> : null}

      {isActiveFavorite(book) ? (
        <View style={styles.favorite}>
          <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={11} tintColor={wood.gilt} />
        </View>
      ) : null}
    </Pressable>
  );

  if (!showStatus) return spine;

  return (
    <View style={styles.marked}>
      {spine}
      <View style={[styles.statusStrip, { backgroundColor: statusInfo(book.status).accent }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  spine: {
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
    borderRightWidth: 3,
    borderRightColor: 'rgba(0,0,0,0.2)',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255,255,255,0.18)',
  },
  pressed: { opacity: 0.8 },
  marked: { gap: 2 },
  statusStrip: { height: 5, borderRadius: 1 },
  band: { position: 'absolute', left: 3, right: 3, height: 2, backgroundColor: wood.gilt, opacity: 0.85 },
  bandTop: { top: 14 },
  bandBottom: { bottom: 12 },
  titleBox: { justifyContent: 'center', transform: [{ rotate: '-90deg' }] },
  // lineHeight bilerek verilmedi: DM Serif Text'te dar satir yuksekligi Turkce harflerin ustunu keser.
  title: { fontFamily: fonts.serif, fontSize: 12, textAlign: 'center' },
  // "Sirada" kitaplarinin ustunden cikan ayrac.
  bookmark: {
    position: 'absolute',
    top: -7,
    right: 5,
    width: 7,
    height: 16,
    backgroundColor: wood.gilt,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: 1,
    borderColor: colors.surface,
  },
  favorite: { position: 'absolute', top: 1, left: 0, right: 2, alignItems: 'center' },
});
