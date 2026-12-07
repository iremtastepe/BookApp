import { SymbolView } from 'expo-symbols';
import { useRef, useState } from 'react';
import { GestureResponderEvent, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, fonts } from '../theme/colors';

// Backend sınırları (UpdateReviewAndRatingRequest): puan 1-5, 0.5 adımlı; yorum en fazla 2000 karakter.
export const MIN_RATING = 1;
export const MAX_RATING = 5;
export const MAX_REVIEW_LENGTH = 2000;

const STAR_SIZE = 46;

type Props = {
  rating: number | null;
  review: string;
  onRatingChange: (rating: number | null) => void;
  onReviewChange: (review: string) => void;
  disabled?: boolean;
  // false: puan temizlenemez (backend kayitli bir puani kaldirmayi desteklemiyor).
  allowClear?: boolean;
};

const formatRating = (rating: number) => String(rating).replace('.', ',');

function ratingWord(rating: number | null): string {
  if (rating === null) return 'Yıldızlara dokunarak puanla';
  if (rating < 2) return 'Beğenmedim';
  if (rating < 3) return 'İdare eder';
  if (rating < 4) return 'İyi';
  if (rating < 5) return 'Çok iyi';
  return 'Favorilerimden!';
}

// "Okudum" değerlendirmesi: büyük yıldızlar (yarım yıldız desteklenir) ve isteğe bağlı yorum. Hiçbiri zorunlu
// değil; dokunulmazsa hiçbir şey gönderilmez. Yıldızın sol yarısına dokunmak x,5; sağ yarısına dokunmak tam puan
// verir (1. yıldızın sol yarısı da 1'dir, çünkü backend en az 1 kabul eder). Seçili puana yeniden dokunmak puanı
// temizler.
export function RatingReview({ rating, review, onRatingChange, onReviewChange, disabled = false, allowClear = true }: Props) {
  const [reviewOpen, setReviewOpen] = useState(review !== '');

  // Dokunma konumu: iOS/Android'de onPress olayında vardır; web'de onPress (click) olayında yoktur, ama
  // basma başlangıcı (onPressIn) olayında vardır. Bu yüzden konum basma anında saklanır.
  const pressX = useRef<number | undefined>(undefined);

  function handleStarPress(star: number, event: GestureResponderEvent) {
    const x = event.nativeEvent.locationX ?? pressX.current;
    const half = typeof x === 'number' && x < STAR_SIZE / 2;
    const next = Math.max(MIN_RATING, half ? star - 0.5 : star);
    if (next !== rating) onRatingChange(next);
    else if (allowClear) onRatingChange(null);
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>Kitabı nasıl buldun?</Text>
        <Text style={styles.hint}>İsteğe bağlı</Text>
      </View>

      <View
        style={styles.stars}
        accessibilityRole="adjustable"
        accessibilityLabel="Puan"
        accessibilityValue={{ text: rating === null ? 'Puan verilmedi' : `${formatRating(rating)} / 5` }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(event) => {
          const current = rating ?? 0;
          if (event.nativeEvent.actionName === 'increment') onRatingChange(Math.min(MAX_RATING, current + 1));
          else if (current - 1 >= MIN_RATING) onRatingChange(current - 1);
          else if (allowClear) onRatingChange(null);
        }}>
        {[1, 2, 3, 4, 5].map((star) => {
          const fill = rating === null ? 0 : Math.max(0, Math.min(1, rating - (star - 1)));
          return (
            <Pressable
              key={star}
              disabled={disabled}
              onPressIn={(event) => {
                pressX.current = event.nativeEvent.locationX;
              }}
              onPress={(event) => handleStarPress(star, event)}
              hitSlop={2}
              style={styles.star}>
              <Text style={[styles.glyph, styles.glyphEmpty]}>★</Text>
              <View style={[styles.fill, { width: STAR_SIZE * fill }]}>
                <Text style={[styles.glyph, styles.glyphFull]}>★</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.captionRow}>
        <Text style={[styles.word, rating !== null && styles.wordActive]}>
          {rating !== null ? `${formatRating(rating)} · ${ratingWord(rating)}` : ratingWord(rating)}
        </Text>
        {rating !== null && allowClear ? (
          <Text
            style={styles.clear}
            onPress={disabled ? undefined : () => onRatingChange(null)}
            accessibilityRole="button"
            accessibilityLabel="Puanı temizle">
            Temizle
          </Text>
        ) : null}
      </View>

      {reviewOpen ? (
        <View style={styles.reviewBox}>
          <TextInput
            value={review}
            onChangeText={onReviewChange}
            editable={!disabled}
            multiline
            maxLength={MAX_REVIEW_LENGTH}
            placeholder="Kitap hakkında ne düşünüyorsun?"
            placeholderTextColor={colors.muted}
            textAlignVertical="top"
            accessibilityLabel="Yorum"
            style={styles.input}
          />
          <Text style={styles.counter}>
            {review.length} / {MAX_REVIEW_LENGTH}
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={() => setReviewOpen(true)}
          disabled={disabled}
          accessibilityRole="button"
          accessibilityLabel="Yorum yaz"
          style={({ pressed }) => [styles.addReview, pressed && styles.pressed]}>
          <SymbolView
            name={{ ios: 'square.and.pencil', android: 'edit', web: 'edit' }}
            size={16}
            tintColor={colors.primary}
          />
          <Text style={styles.addReviewText}>Yorum yaz</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  headerRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 },
  title: { fontFamily: fonts.serif, fontSize: 20, color: colors.primary },
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  stars: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  star: { width: STAR_SIZE, height: STAR_SIZE, alignItems: 'center', justifyContent: 'center' },
  glyph: { fontSize: STAR_SIZE - 4, lineHeight: STAR_SIZE, width: STAR_SIZE, textAlign: 'center' },
  glyphEmpty: { color: '#E3D8D4' },
  glyphFull: { color: '#C99A2E' },
  fill: { position: 'absolute', top: 0, left: 0, height: STAR_SIZE, overflow: 'hidden' },
  captionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, minHeight: 20 },
  word: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  wordActive: { fontFamily: fonts.bold, color: colors.primary },
  clear: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, textDecorationLine: 'underline' },
  addReview: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addReviewText: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary },
  pressed: { opacity: 0.7 },
  reviewBox: { gap: 4 },
  input: {
    minHeight: 96,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    backgroundColor: colors.background,
    padding: 12,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.text,
  },
  counter: { alignSelf: 'flex-end', fontFamily: fonts.sans, fontSize: 11, color: colors.muted },
});
