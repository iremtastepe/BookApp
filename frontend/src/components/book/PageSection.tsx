import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { updatePageCount, updateProgress } from '../../api/libraryItem';
import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { MAX_PAGE_COUNT, parsePage, progressText } from '../../utils/bookManage';
import { todayLocal } from '../../utils/dates';
import { ProgressBar } from '../ProgressBar';
import { Hint, Notice, SaveButton, Section, SectionProps } from './parts';

type FieldProps = SectionProps & {
  field: 'pageCount' | 'currentPage';
  label: string;
  saved: number | null;
  min: number;
  max: number;
  editable: boolean;
  clearWarning: string;
  send: (value: number | null) => Promise<UserBookDto>;
  successText?: (updated: UserBookDto) => string;
  validate?: (value: number | null) => string | null;
};

// Tek sayfa kutusu. Bos birakip kaydetmek degeri siler (once onay istenir).
function PageField(props: FieldProps) {
  const { item, field, saved } = props;
  // null: kullanici dokunmadi, sunucudaki deger gosterilir.
  const [draft, setDraft] = useState<string | null>(null);
  const savedText = saved === null ? '' : String(saved);
  const text = draft ?? savedText;
  const editable = props.editable && !props.locked;

  function submit() {
    const parsed = parsePage(text, props.min, props.max);
    if ('error' in parsed) return item.fail(field, parsed.error);
    const problem = props.validate?.(parsed.value) ?? null;
    if (problem !== null) return item.fail(field, problem);

    const run = async () => {
      if (await item.save(field, () => props.send(parsed.value), props.successText)) setDraft(null);
    };
    if (parsed.value === null) {
      props.ask({ title: `${props.label} silinsin mi?`, lines: [props.clearWarning], confirmLabel: 'Sil', onConfirm: () => void run() });
    } else {
      void run();
    }
  }

  return (
    <View style={styles.field}>
      <Text style={styles.label}>{props.label}</Text>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setDraft}
          editable={editable && item.saving === null}
          keyboardType="number-pad"
          maxLength={5}
          placeholder="Girilmedi"
          placeholderTextColor={colors.muted}
          accessibilityLabel={props.label}
          style={[styles.input, !editable && styles.readOnly]}
        />
        {editable ? (
          <SaveButton item={item} field={field} label="Kaydet" onPress={submit} disabled={text.trim() === savedText} />
        ) : null}
      </View>
      <Notice item={item} field={field} />
    </View>
  );
}

export function PageSection({ item, locked, ask, book }: SectionProps & { book: UserBookDto }) {
  const isRead = book.status === ReadingStatus.Read;
  // Okudum'da toplam sayfa biliniyorsa okunan sayfa ona esittir.
  const currentFixed = isRead && book.pageCount !== null;
  const shared = { item, locked, ask };

  return (
    <Section title="Sayfa ve ilerleme">
      <Text style={styles.summary}>{progressText(book)}</Text>
      {book.pageCount !== null && book.progressPercentage !== null ? (
        <ProgressBar percent={Math.min(100, book.progressPercentage)} color={colors.secondary} />
      ) : null}

      <PageField
        {...shared}
        field="pageCount"
        label="Toplam sayfa"
        saved={book.pageCount}
        min={1}
        max={MAX_PAGE_COUNT}
        editable
        clearWarning="Toplam sayfa bilinmiyor olur ve ilerleme yüzdesi gösterilemez."
        validate={(value) =>
          value !== null && !isRead && book.currentPage !== null && value < book.currentPage
            ? `Toplam sayfa, okunan sayfadan (${book.currentPage}) küçük olamaz.`
            : null
        }
        send={(value) => updatePageCount(book.id, value)}
      />
      {isRead ? <Hint>&quot;Okuduklarım&quot; durumunda okunan sayfa, toplam sayfaya eşitlenir.</Hint> : null}

      <PageField
        {...shared}
        field="currentPage"
        label="Okunan sayfa"
        saved={book.currentPage}
        min={0}
        max={book.pageCount ?? 1000000}
        editable={!currentFixed}
        clearWarning="Kayıtlı sayfa ilerlemesi silinir."
        send={(value) => updateProgress(book.id, value, todayLocal())}
        successText={(updated) =>
          updated.status === book.status
            ? 'Kaydedildi.'
            : updated.status === ReadingStatus.Read
              ? 'Son sayfaya ulaştın: kitap "Okuduklarım" durumuna geçti.'
              : 'Kaydedildi: kitap "Okuyorum" durumuna geçti.'
        }
      />
      <Hint>
        {currentFixed
          ? 'Okunan sayfayı değiştirmek için önce durumu "Okuyorum" yap.'
          : book.status === ReadingStatus.DidNotFinish
            ? 'Sayfa girmek durumu değiştirmez.'
            : isRead
              ? 'Toplam sayfa girilirse okunan sayfa ona eşitlenir.'
              : 'İlk sayfaları girmek kitabı "Okuyorum", son sayfayı girmek "Okuduklarım" yapar.'}
      </Hint>
    </Section>
  );
}

const styles = StyleSheet.create({
  summary: { fontFamily: fonts.bold, fontSize: 15, color: colors.secondary },
  field: { gap: 6 },
  label: { fontFamily: fonts.bold, fontSize: 13, color: colors.text },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
  },
  readOnly: { backgroundColor: colors.background, color: colors.muted },
});
