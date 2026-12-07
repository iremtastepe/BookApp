import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { BookSearchResult } from '../api/types';
import { colors, fonts } from '../theme/colors';
import { BookCover } from './BookCover';

type Props = {
  book: BookSearchResult;
  onPress: () => void;
  // Bu kitap şu an açılıyor (katalağa alınıyor): ok yerine gösterge görünür.
  loading?: boolean;
  disabled?: boolean;
};

// Arama sonucundaki tek kitap: kapak, başlık, yazar ve yardımcı bilgiler (yıl, sayfa, tür).
export function BookResultCard({ book, onPress, loading = false, disabled = false }: Props) {
  const meta = [
    book.publishedYear !== null ? `${book.publishedYear}` : null,
    book.pageCount !== null ? `${book.pageCount} sayfa` : null,
    book.genre,
  ]
    .filter((part): part is string => part !== null && part !== '')
    .join(' · ');

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.author}`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed, disabled && !loading && styles.dim]}>
      <BookCover title={book.title} uri={book.coverImageUrl} width={60} height={90} radius={6} fontSize={9} />

      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={2}>{book.title}</Text>
        <Text style={styles.author} numberOfLines={1}>{book.author}</Text>
        {meta !== '' ? <Text style={styles.meta} numberOfLines={1}>{meta}</Text> : null}
      </View>

      <View style={styles.trailing}>
        {loading ? (
          <ActivityIndicator color={colors.primary} />
        ) : (
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={18}
            tintColor={colors.muted}
          />
        )}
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#5A3A35',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  pressed: { opacity: 0.85 },
  dim: { opacity: 0.55 },
  info: { flex: 1, minWidth: 0, gap: 3 },
  title: { fontFamily: fonts.serif, fontSize: 19, color: colors.primary },
  author: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  meta: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  trailing: { width: 24, alignItems: 'center' },
});
