import { useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { BookResponse } from '../api/types';
import { colors, fonts } from '../theme/colors';

const COVER_WIDTH = 96;
const COVER_HEIGHT = 148;

// Kapak yoksa veya yüklenemezse, başlık yazılı renkli kapak gösterilir (Ana Sayfa'daki ile aynı mantık).
function Cover({ title, uri }: { title: string; uri: string | null }) {
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return <Image source={{ uri }} style={styles.cover} resizeMode="cover" onError={() => setFailed(true)} />;
  }

  return (
    <View style={[styles.cover, styles.placeholder]}>
      <Text style={styles.placeholderText} numberOfLines={6}>{title}</Text>
    </View>
  );
}

// Bulunan kitabın doğrulama kartı: kullanıcı kitaplığa eklemeden önce bilgileri kontrol eder.
export function BookInfoCard({ book }: { book: BookResponse }) {
  const details = [
    book.isbn ? `ISBN: ${book.isbn}` : null,
    book.pageCount !== null ? `${book.pageCount} sayfa` : null,
    book.publishedYear !== null ? `${book.publishedYear}` : null,
    book.genre,
  ].filter((line): line is string => line !== null && line !== '');

  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <Cover title={book.title} uri={book.coverImageUrl} />
        <View style={styles.info}>
          <Text style={styles.title}>{book.title}</Text>
          <Text style={styles.author}>{book.author}</Text>
          {details.map((line) => (
            <Text key={line} style={styles.detail}>{line}</Text>
          ))}
        </View>
      </View>
      {book.description ? (
        <Text style={styles.description} numberOfLines={5}>{book.description}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    gap: 12,
  },
  top: { flexDirection: 'row', gap: 14 },
  cover: { width: COVER_WIDTH, height: COVER_HEIGHT, borderRadius: 8, backgroundColor: colors.border },
  placeholder: { backgroundColor: colors.primary, justifyContent: 'center', padding: 8 },
  placeholderText: { fontFamily: fonts.serif, fontSize: 13, color: colors.surface, textAlign: 'center' },
  info: { flex: 1, gap: 4 },
  title: { fontFamily: fonts.serif, fontSize: 20, color: colors.primary },
  author: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, marginBottom: 4 },
  detail: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  description: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, lineHeight: 19 },
});
