import { StyleSheet, Text, View } from 'react-native';

import { BookResponse } from '../api/types';
import { colors, fonts } from '../theme/colors';
import { BookCover } from './BookCover';

const COVER_WIDTH = 132;
const COVER_HEIGHT = 200;

// Kitap detay ekranının üst bölümü: büyük kapak, başlık, yazar ve küçük bilgi etiketleri.
// Boş (null) alanlar hiç gösterilmez.
export function BookHero({ book }: { book: BookResponse }) {
  const facts = [
    book.publishedYear !== null ? `${book.publishedYear}` : null,
    book.pageCount !== null ? `${book.pageCount} sayfa` : null,
    book.genre,
  ].filter((fact): fact is string => fact !== null && fact !== '');

  return (
    <View style={styles.hero}>
      {/* Gölge dıştaki sade kutuda; kapak içeride kırpılır (köşeler yuvarlak). */}
      <View style={styles.coverShadow}>
        <BookCover
          title={book.title}
          uri={book.coverImageUrl}
          width={COVER_WIDTH}
          height={COVER_HEIGHT}
          radius={10}
          fontSize={16}
        />
      </View>

      <View style={styles.texts}>
        <Text style={styles.title}>{book.title}</Text>
        <Text style={styles.author}>{book.author}</Text>
      </View>

      {facts.length > 0 || book.isbn ? (
        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact} style={styles.fact}>
              <Text style={styles.factText}>{fact}</Text>
            </View>
          ))}
          {book.isbn ? (
            <View style={styles.fact}>
              <Text style={styles.factText}>ISBN {book.isbn}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 16, paddingTop: 8 },
  coverShadow: {
    width: COVER_WIDTH,
    height: COVER_HEIGHT,
    borderRadius: 10,
    backgroundColor: colors.surface,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.22,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  texts: { alignSelf: 'stretch', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  // lineHeight bilerek verilmedi: Serif yazı tipinin satır metrikleri geniştir; dar bir lineHeight iOS'ta
  // büyük harflerin ve Türkçe noktalı/şapkalı harflerin üst kısmını keser.
  title: { fontFamily: fonts.serif, fontSize: 29, color: colors.primary, textAlign: 'center' },
  author: { fontFamily: fonts.sans, fontSize: 16, color: colors.text, textAlign: 'center' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  fact: {
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  factText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
});
