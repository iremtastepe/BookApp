import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { updatePageCount, updateProgress } from '../../api/libraryItem';
import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { MAX_PAGE_COUNT, parsePage, progressText } from '../../utils/bookManage';
import { todayLocal } from '../../utils/dates';
import { ReadingProgressCard } from './ReadingProgressCard';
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

  // Okunan sayfa degistirilebiliyorsa soru olarak sorulur (okurken en sik kullanilan alan).
  const asking = !currentFixed && !isRead && !locked;
  // Sayfa kutulari yer kaplamasin diye kapali gelir; ilerleme ozetine dokununca acilir.
  const [open, setOpen] = useState(false);

  return (
    <Section title="Sayfa ve ilerleme">
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={open ? 'Sayfa bilgilerini gizle' : 'Okunan ve toplam sayfayı düzenle'}
        style={({ pressed }) => pressed && styles.pressed}>
        <ReadingProgressCard book={book} expanded={open} />
      </Pressable>

      {open ? (
      <View style={styles.card}>
        <PageField
          {...shared}
          field="currentPage"
          label={asking ? 'Kaçıncı sayfadasın?' : 'Okunan sayfa'}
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
                ? 'Son sayfaya ulaştın: kitap "Okudum" durumuna geçti.'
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
                : 'İlk sayfaları girmek kitabı "Okuyorum", son sayfayı girmek "Okudum" yapar.'}
        </Hint>

        <View style={styles.divider} />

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
        {isRead ? <Hint>&quot;Okudum&quot; durumunda okunan sayfa, toplam sayfaya eşitlenir.</Hint> : null}
      </View>
      ) : null}
    </Section>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: 10,
    padding: 14,
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 2 },
  pressed: { opacity: 0.8 },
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
    backgroundColor: colors.background,
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.text,
  },
  readOnly: { backgroundColor: colors.background, color: colors.muted },
});
