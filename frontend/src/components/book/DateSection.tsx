import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { updateStartedDate } from '../../api/books';
import { updateFinishedDate } from '../../api/libraryItem';
import { ReadingStatus, UserBookDto } from '../../api/types';
import { colors } from '../../theme/colors';
import { choiceFromDate, dateChange, finishedOf, startedOf } from '../../utils/bookManage';
import {
  DateChoice,
  finishBounds,
  formatPartialDateTr,
  LocalDate,
  PartialDate,
  startBounds,
  validateFinishedDate,
  validateStartedDate,
} from '../../utils/dates';
import { DateField } from '../DateField';
import { Hint, Notice, SaveButton, Section, SectionProps } from './parts';

type FieldProps = SectionProps & {
  field: 'started' | 'finished';
  label: string;
  saved: PartialDate | null;
  emptyIsUnknown: boolean;
  bounds: { min: LocalDate; max: LocalDate };
  validate: (date: PartialDate) => string | null;
  send: (value: PartialDate | 'unknown') => Promise<UserBookDto>;
};

// Tek tarih alani: secim once ekranda kalir, "Kaydet" ile gonderilir. Kayitli tarihi silmek onay ister.
function SavedDateField(props: FieldProps) {
  const { item, field, saved } = props;
  const [draft, setDraft] = useState<DateChoice | null>(null);
  const choice = draft ?? choiceFromDate(saved, props.emptyIsUnknown);
  const change = dateChange(saved, choice);

  function submit() {
    if (change === null) return;
    if (change !== 'unknown') {
      const problem = props.validate(change);
      if (problem !== null) return item.fail(field, problem);
    }
    const run = async () => {
      if (await item.save(field, () => props.send(change))) setDraft(null);
    };
    if (change === 'unknown' && saved !== null) {
      props.ask({
        title: `${props.label} silinsin mi?`,
        lines: [`Kayıtlı tarih (${formatPartialDateTr(saved)}) silinir ve "bilinmiyor" olur.`],
        confirmLabel: 'Sil',
        onConfirm: () => void run(),
      });
    } else {
      void run();
    }
  }

  return (
    <View style={styles.field}>
      <View style={styles.card}>
        <DateField
          label={props.label}
          caption="Gün, ay veya yıl"
          icon={
            field === 'started'
              ? { ios: 'play.circle', android: 'play_circle', web: 'play_circle' }
              : { ios: 'flag', android: 'flag', web: 'flag' }
          }
          allowPartial
          choice={choice}
          onChange={setDraft}
          minDate={props.bounds.min}
          maxDate={props.bounds.max}
          disabled={props.locked || item.saving !== null}
        />
      </View>
      {change !== null && !props.locked ? (
        <SaveButton item={item} field={field} label={`${props.label}ni kaydet`} onPress={submit} />
      ) : null}
      <Notice item={item} field={field} />
    </View>
  );
}

export function DateSection({ item, locked, ask, book }: SectionProps & { book: UserBookDto }) {
  const started = startedOf(book);
  const finished = finishedOf(book);
  const isRead = book.status === ReadingStatus.Read;
  const hasStart = book.status !== ReadingStatus.NotStarted && book.status !== ReadingStatus.NextUp;
  const shared = { item, locked, ask };

  return (
    <Section title="Tarihler">
      {hasStart ? (
        <SavedDateField
          {...shared}
          field="started"
          label="Başlangıç tarihi"
          saved={started}
          emptyIsUnknown={false}
          bounds={startBounds(isRead ? finished : null)}
          validate={(date) => validateStartedDate(date)}
          send={(value) => updateStartedDate(book.id, value)}
        />
      ) : (
        <Hint>Başlangıç tarihi &quot;Okuyorum&quot;, &quot;Okuduklarım&quot; veya &quot;Yarım Bıraktıklarım&quot; durumunda girilir.</Hint>
      )}
      {isRead ? (
        <SavedDateField
          {...shared}
          field="finished"
          label="Bitiş tarihi"
          saved={finished}
          emptyIsUnknown
          bounds={finishBounds(started)}
          validate={(date) => validateFinishedDate(date)}
          send={(value) => updateFinishedDate(book.id, value)}
        />
      ) : (
        <Hint>Bitiş tarihi yalnızca &quot;Okuduklarım&quot; durumunda girilir.</Hint>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  field: { gap: 8 },
  card: { backgroundColor: colors.surface, borderRadius: 18, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' },
});
