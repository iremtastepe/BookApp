// Bes yildiz; puan 0,5 adimli. Puansiz kitapta bos yildizlar. (Ana Sayfa'daki "Son Bitirdiklerim" ile ayni gorunum.)

import { StyleSheet, Text, View } from 'react-native';

import { woodTones } from '../../theme/tokens';

export function Stars({ rating, size = 13 }: { rating: number | null; size?: number }) {
  return (
    <View style={styles.row} accessibilityLabel={rating !== null ? `${rating} yıldız` : 'Puan yok'}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = rating === null ? 0 : Math.max(0, Math.min(1, rating - (star - 1)));
        const box = { width: size, height: size + 2 };
        const glyph = { fontSize: size, lineHeight: size + 2 };
        return (
          <View key={star} style={[styles.star, box]}>
            <Text style={[glyph, styles.empty]}>★</Text>
            <View style={[styles.fill, { width: size * fill }]}>
              <Text style={[glyph, styles.full]}>★</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 1 },
  star: { alignItems: 'center', justifyContent: 'center' },
  empty: { color: '#D9CCB7' },
  full: { color: woodTones.brass },
  fill: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
});
