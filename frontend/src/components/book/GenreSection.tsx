// Kitap yonetim ekraninda "Tür" bolumu: acilir kapanir secici, tura dokununca hemen kaydedilir. Secim yalnizca bu kullaniciya
// gecerlidir; ortak katalogdaki turu degistirmez. Kendi secimini kaldirinca katalogdaki tur (varsa) geri gelir.

import { StyleSheet, Text, View } from 'react-native';

import { updateGenre } from '../../api/genres';
import { UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { GenreSelect } from '../GenreSelect';
import { Hint, Notice, Section, SectionProps } from './parts';

export function GenreSection({ item, locked, book }: SectionProps & { book: UserBookDto }) {
  const saving = item.saving === 'genre';

  function select(genre: string) {
    if (genre === book.genre) return;
    void item.save('genre', () => updateGenre(book.id, genre), () => `Tür "${genre}" olarak kaydedildi.`);
  }

  function reset() {
    void item.save('genre', () => updateGenre(book.id, null), (updated) =>
      updated.genre !== null ? `Katalogdaki tür (${updated.genre}) geri geldi.` : 'Tür seçimin kaldırıldı.',
    );
  }

  return (
    <Section title="Tür">
      <View style={styles.card}>
        <GenreSelect value={book.genre} onSelect={select} disabled={locked || item.saving !== null} placeholder="Tür seçilmedi" />
        <Notice item={item} field="genre" />
        {book.hasCustomGenre && !locked ? (
          <View style={styles.row}>
            <Hint>Bu tür senin seçimin.</Hint>
            <Text style={[styles.link, saving && styles.muted]} onPress={saving ? undefined : reset} accessibilityRole="button">
              Seçimi kaldır
            </Text>
          </View>
        ) : (
          <Hint>
            {book.genre === null
              ? 'Bu kitabın türü bilinmiyor. Bir tür seçersen istatistiklerinde sayılır.'
              : 'Tür kitap bilgilerinden geldi. Değiştirirsen yalnızca senin kitaplığında değişir.'}
          </Hint>
        )}
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 12,
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  link: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary, textDecorationLine: 'underline' },
  muted: { opacity: 0.5 },
});
