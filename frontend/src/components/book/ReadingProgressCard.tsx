import { SymbolView } from 'expo-symbols';
import { StyleSheet, Text, View } from 'react-native';

import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { finishedOf, startedOf } from '../../utils/bookManage';
import { formatPartialDateTr } from '../../utils/dates';
import { ProgressRing } from '../ProgressRing';

// Yonetim ekraninin ilerleme ozeti: solda yuzde halkasi, sagda sayfa, kalan sayfa ve tarih.
// expanded verilirse sagda ac/kapa oku ve "Düzenle" yazisi gosterilir (kart dokunulabilir baslik olarak kullanilir).
export function ReadingProgressCard({ book, expanded }: { book: UserBookDto; expanded?: boolean }) {
  const { currentPage, pageCount, progressPercentage } = book;
  const percent = progressPercentage === null ? null : Math.min(100, Math.round(progressPercentage));
  const started = startedOf(book);
  const finished = finishedOf(book);

  const pages =
    currentPage !== null && pageCount !== null
      ? `s. ${currentPage} / ${pageCount}`
      : currentPage !== null
        ? `${currentPage}. sayfa`
        : pageCount !== null
          ? `${pageCount} sayfa`
          : 'Sayfa bilgisi girilmedi';

  const left = currentPage !== null && pageCount !== null ? pageCount - currentPage : null;
  const remaining =
    book.status === ReadingStatus.Read
      ? 'Kitabı bitirdin'
      : left !== null && left > 0
        ? `${left} sayfa kaldı`
        : pageCount === null && currentPage !== null
          ? 'Toplam sayfa bilinmiyor'
          : null;

  const dateLine =
    finished !== null
      ? `Bitirdin: ${formatPartialDateTr(finished)}`
      : started !== null
        ? `Başladın: ${formatPartialDateTr(started)}`
        : null;

  return (
    <View style={styles.card}>
      <ProgressRing percent={percent ?? 0}>
        <Text style={styles.percent} allowFontScaling={false}>
          {percent === null ? '–' : `%${percent}`}
        </Text>
      </ProgressRing>
      <View style={styles.texts}>
        <Text style={styles.pages}>{pages}</Text>
        {remaining !== null ? <Text style={styles.meta}>{remaining}</Text> : null}
        {dateLine !== null ? <Text style={styles.meta}>{dateLine}</Text> : null}
      </View>
      {expanded !== undefined ? (
        <View style={styles.toggle}>
          <SymbolView
            name={expanded ? { ios: 'chevron.up', android: 'expand_less', web: 'expand_less' } : { ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
            size={20}
            tintColor={colors.primary}
          />
          <Text style={styles.toggleText}>{expanded ? 'Kapat' : 'Düzenle'}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  // lineHeight bilerek verilmedi: Serif yazı tipinde dar satır yüksekliği Türkçe harflerin üstünü keser.
  percent: { fontFamily: fonts.serif, fontSize: 22, color: colors.secondary },
  texts: { flex: 1, minWidth: 0, gap: 3 },
  pages: { fontFamily: fonts.bold, fontSize: 15, color: colors.secondary },
  meta: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  toggle: { alignItems: 'center', gap: 2 },
  toggleText: { fontFamily: fonts.sans, fontSize: 11, color: colors.primary },
});
