import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { updateStatus, partialPayload } from '../../api/books';
import { ReadingStatus, readingStatusLabels, UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { hasStoredOpinion, startedOf, statusChangeLosses } from '../../utils/bookManage';
import { choiceValue, DateChoice, defaultAddDateState, finishBounds, isStartAfterFinish, PartialDate } from '../../utils/dates';
import { DateField } from '../DateField';
import { StatusCards } from '../StatusCards';
import { Hint, Notice, SaveButton, Section, SectionProps } from './parts';

// Okuma durumu. "Okudum" bitis tarihi istedigi icin once tarih sorulur; veri silen veya uzerine yazan
// gecislerde once onay penceresi acilir.
// onSaved: durum kaydedilince cagrilir (yonetim ekrani secimi kapatir).
export function StatusSection({
  item,
  locked,
  ask,
  book,
  onSaved,
}: SectionProps & { book: UserBookDto; onSaved?: () => void }) {
  // null: Okudum'a gecis hazirligi yok.
  const [finish, setFinish] = useState<DateChoice | null>(null);
  const started = startedOf(book);

  function apply(next: ReadingStatus, extra?: Parameters<typeof updateStatus>[2]) {
    const run = async () => {
      const ok = await item.save(
        'status',
        () => updateStatus(book.id, next, extra),
        (updated) => `Durum "${readingStatusLabels[updated.status]}" olarak kaydedildi.`,
      );
      if (ok) {
        setFinish(null);
        onSaved?.();
      }
    };

    const losses = statusChangeLosses(book, next);
    if (losses.length === 0) {
      void run();
      return;
    }
    ask({
      title: `"${readingStatusLabels[next]}" durumuna geçilsin mi?`,
      lines: [
        ...losses,
        ...(book.status === ReadingStatus.Read && hasStoredOpinion(book)
          ? ['Favori, puan ve yorum saklanır; kitap tekrar "Okudum" durumuna alınınca geri görünür.']
          : []),
      ],
      confirmLabel: 'Değiştir',
      onConfirm: () => void run(),
    });
  }

  function select(next: ReadingStatus) {
    if (next === book.status) setFinish(null);
    else if (next === ReadingStatus.Read) setFinish(defaultAddDateState(ReadingStatus.Read).finish);
    else {
      setFinish(null);
      apply(next);
    }
  }

  function markRead() {
    if (finish === null) return;
    const date: PartialDate | null = choiceValue(finish);
    if (!finish.unknown && date === null) return item.fail('status', 'Bitiş tarihini seç veya "Bilmiyorum" de.');
    if (date !== null && started !== null && isStartAfterFinish(started, date)) {
      return item.fail('status', 'Bitiş tarihi başlangıç tarihinden önce olamaz.');
    }
    apply(ReadingStatus.Read, finish.unknown ? { finishedDateUnknown: true } : { finishedDate: partialPayload(date!) });
  }

  const bounds = finishBounds(started);
  // Kitap bu arada "Okuduklarım" olduysa (örn. son sayfa girildi) tarih paneli kapanır.
  const pending = book.status === ReadingStatus.Read ? null : finish;

  return (
    <Section title="Okuma durumu">
      <StatusCards
        value={pending !== null ? ReadingStatus.Read : book.status}
        onChange={select}
        disabled={locked || item.saving !== null}
      />
      {pending !== null ? (
        <View style={styles.pending}>
          <View style={styles.card}>
            <DateField
              label="Bitiş tarihi"
              caption="Gün, ay veya yıl"
              icon={{ ios: 'flag', android: 'flag', web: 'flag' }}
              allowPartial
              choice={pending}
              onChange={setFinish}
              minDate={bounds.min}
              maxDate={bounds.max}
              disabled={item.saving !== null}
            />
          </View>
          <SaveButton item={item} field="status" label="Okudum olarak kaydet" onPress={markRead} />
          <Text style={styles.cancel} onPress={() => setFinish(null)} accessibilityRole="button">
            Vazgeç
          </Text>
        </View>
      ) : null}
      {book.status !== ReadingStatus.Read && hasStoredOpinion(book) ? (
        <Hint>Bu kitabın favori, puan veya yorum bilgisi saklı; &quot;Okudum&quot; durumunda yeniden görünür.</Hint>
      ) : null}
      <Notice item={item} field="status" />
    </Section>
  );
}

const styles = StyleSheet.create({
  pending: { gap: 10 },
  card: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
  cancel: { alignSelf: 'center', fontFamily: fonts.bold, fontSize: 14, color: colors.muted, textDecorationLine: 'underline', padding: 6 },
});
