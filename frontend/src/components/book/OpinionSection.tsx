import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { updateReviewAndRating } from '../../api/books';
import { setFavorite } from '../../api/libraryItem';
import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { RatingReview } from '../RatingReview';
import { Hint, Notice, SaveButton, Section, SectionProps } from './parts';

// Favori, puan ve yorum: yalnizca "Okudum" durumunda gosterilir ve degistirilir. Her biri ayri kaydedilir.
export function OpinionSection({ item, locked, ask, book }: SectionProps & { book: UserBookDto }) {
  if (book.status !== ReadingStatus.Read) {
    return (
      <Section title="Favori, puan ve yorum">
        <Hint>Bu bölüm yalnızca &quot;Okuduklarım&quot; durumundaki kitaplarda kullanılır.</Hint>
      </Section>
    );
  }
  return <ReadOpinion item={item} locked={locked} ask={ask} book={book} />;
}

function ReadOpinion({ item, locked, ask, book }: SectionProps & { book: UserBookDto }) {
  // undefined: kullanici dokunmadi, sunucudaki deger gosterilir.
  const [ratingDraft, setRatingDraft] = useState<number | null | undefined>(undefined);
  const [reviewDraft, setReviewDraft] = useState<string | undefined>(undefined);
  const savedReview = book.review ?? '';
  const rating = ratingDraft === undefined ? book.rating : ratingDraft;
  const review = reviewDraft ?? savedReview;
  const ratingChanged = rating !== null && rating !== book.rating;
  const reviewChanged = review.trim() !== savedReview;
  const disabled = locked || item.saving !== null;

  async function saveRating() {
    if (rating === null) return;
    if (await item.save('rating', () => updateReviewAndRating(book.id, { rating }))) setRatingDraft(undefined);
  }

  function saveReview() {
    const text = review.trim();
    const run = async () => {
      if (await item.save('review', () => updateReviewAndRating(book.id, { review: text }))) setReviewDraft(undefined);
    };
    if (text === '') {
      ask({ title: 'Yorum silinsin mi?', lines: ['Kayıtlı yorumun silinir.'], confirmLabel: 'Sil', onConfirm: () => void run() });
    } else {
      void run();
    }
  }

  return (
    <Section title="Favori, puan ve yorum">
      <Pressable
        onPress={() => void item.save('favorite', () => setFavorite(book.id, !book.isFavorite))}
        disabled={disabled}
        accessibilityRole="switch"
        accessibilityLabel="Favori"
        accessibilityState={{ checked: book.isFavorite, disabled }}
        style={[styles.favorite, book.isFavorite && styles.favoriteOn]}>
        {item.saving === 'favorite' ? (
          <ActivityIndicator color={book.isFavorite ? colors.surface : colors.primary} />
        ) : (
          <SymbolView
            name={
              book.isFavorite
                ? { ios: 'heart.fill', android: 'favorite', web: 'favorite' }
                : { ios: 'heart', android: 'favorite', web: 'favorite' }
            }
            size={20}
            tintColor={book.isFavorite ? colors.surface : colors.primary}
          />
        )}
        <Text style={[styles.favoriteText, book.isFavorite && styles.favoriteTextOn]}>
          {book.isFavorite ? 'Favorilerimde' : 'Favorilere ekle'}
        </Text>
      </Pressable>
      <Notice item={item} field="favorite" />

      <RatingReview
        rating={rating}
        review={review}
        onRatingChange={setRatingDraft}
        onReviewChange={setReviewDraft}
        disabled={disabled}
        allowClear={book.rating === null}
      />
      {book.rating !== null ? <Hint>Kayıtlı puan kaldırılamaz, yalnızca değiştirilebilir.</Hint> : null}

      {!locked ? (
        <View style={styles.buttons}>
          <View style={styles.button}>
            <SaveButton item={item} field="rating" label="Puanı kaydet" onPress={() => void saveRating()} disabled={!ratingChanged} />
          </View>
          <View style={styles.button}>
            <SaveButton item={item} field="review" label="Yorumu kaydet" onPress={saveReview} disabled={!reviewChanged} />
          </View>
        </View>
      ) : null}
      <Notice item={item} field="rating" />
      <Notice item={item} field="review" />
    </Section>
  );
}

const styles = StyleSheet.create({
  favorite: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  favoriteOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  favoriteText: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
  favoriteTextOn: { color: colors.surface },
  buttons: { flexDirection: 'row', gap: 8 },
  button: { flex: 1 },
});
