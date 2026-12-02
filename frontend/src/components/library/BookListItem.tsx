import { SymbolView } from 'expo-symbols';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts, wood } from '../../theme/colors';
import { BookCover } from '../BookCover';
import { ProgressBar } from '../ProgressBar';
import { activeRating, bookLabel, formatRating, isActiveFavorite, pageText, statusInfo } from './bookInfo';

// Liste gorunumundeki tek kitap: kapak, baslik, yazar, durum, puan, favori ve (okunuyorsa) ilerleme.
export function BookListItem({ book, onPress }: { book: UserBookDto; onPress: (book: UserBookDto) => void }) {
  const status = statusInfo(book.status);
  const pages = pageText(book);
  const rating = activeRating(book);
  const showProgress =
    (book.status === ReadingStatus.Reading || book.status === ReadingStatus.DidNotFinish) &&
    book.progressPercentage !== null;

  return (
    <Pressable
      onPress={() => onPress(book)}
      accessibilityRole="button"
      accessibilityLabel={bookLabel(book)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <BookCover title={book.title} uri={book.coverImageUrl} width={62} height={93} radius={6} fontSize={9} />

      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text style={styles.title} numberOfLines={2}>
            {book.title}
          </Text>
          {isActiveFavorite(book) ? (
            <SymbolView name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }} size={17} tintColor={colors.primary} />
          ) : null}
        </View>
        <Text style={styles.author} numberOfLines={1}>
          {book.author}
        </Text>

        <View style={styles.metaRow}>
          <View style={[styles.pill, { backgroundColor: status.accent }]}>
            <Text style={styles.pillText}>{status.label}</Text>
          </View>
          {rating !== null ? (
            <View style={styles.rating}>
              <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={13} tintColor={wood.gilt} />
              <Text style={styles.meta}>{formatRating(rating)}</Text>
            </View>
          ) : null}
          {pages !== null ? <Text style={styles.meta}>{pages}</Text> : null}
        </View>

        {showProgress ? (
          <View style={styles.progressRow}>
            <View style={styles.progress}>
              <ProgressBar percent={Math.min(100, book.progressPercentage ?? 0)} color={colors.secondary} />
            </View>
            <Text style={styles.percent}>%{Math.round(book.progressPercentage ?? 0)}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pressed: { opacity: 0.85 },
  info: { flex: 1, minWidth: 0, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 17, color: colors.primary },
  author: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 2 },
  pill: { paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontFamily: fonts.bold, fontSize: 11, color: colors.surface },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 2 },
  progress: { flex: 1 },
  percent: { fontFamily: fonts.bold, fontSize: 12, color: colors.secondary },
});
