import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme/colors';
import {
  compareDates,
  DateParts3,
  daysInMonth,
  formatPartialDateTr,
  LocalDate,
  monthNameTr,
  PartialDate,
  todayLocal,
} from '../utils/dates';

type Active = 'year' | 'month' | 'day';

type Props = {
  visible: boolean;
  title: string;
  // Açılışta dolu gelen mevcut seçim (hassasiyeti kadarıyla). Yoksa üç kutu da boştur.
  selected: PartialDate | null;
  // Seçilebilir aralık (ikisi de dahil).
  min: LocalDate;
  max: LocalDate;
  // true: bildiği kadarını seçebilir (yalnızca yıl, ay·yıl veya tam gün) - bitiş tarihi.
  // false: yalnızca tam gün - başlangıç tarihi (backend sınırı).
  allowPartial: boolean;
  // "Bilmiyorum" düğmesi. Verilmezse düğme gösterilmez.
  onUnknown?: () => void;
  // Seçim yapılınca çağrılır ve sayfa kapanır. value yalnızca bilinen bileşenleri taşır.
  onPick: (value: PartialDate) => void;
  onClose: () => void;
};

const WEEKDAYS = ['Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct', 'Pz'];
const PANEL_HEIGHT = 262;

function chunk<T>(items: T[], size: number): (T | null)[][] {
  const rows: (T | null)[][] = [];
  for (let i = 0; i < items.length; i += size) {
    const row: (T | null)[] = items.slice(i, i + size);
    while (row.length < size) row.push(null);
    rows.push(row);
  }
  return rows;
}

const initialActive = (selected: PartialDate | null): Active =>
  !selected ? 'year' : selected.month === undefined ? 'month' : 'day';

// Tarih seçme sayfası: "bildiğin kadarını seç".
//
// Üstte üç büyük kutu (Yıl · Ay · Gün). Kullanıcı soldan sağa seçer: yıl seçilince ay, ay seçilince gün paneli
// açılır. Tarihin hassasiyeti, KAÇ kutunun dolu olduğundan doğar; ayrıca hassasiyet seçmek gerekmez:
//   yalnızca yıl dolu  -> "2023 olarak kaydet"   -> { year }
//   yıl + ay dolu      -> "Mayıs 2023 olarak kaydet" -> { year, month }
//   gün seçmek         -> tek dokunuşla tam tarihi kaydeder -> { year, month, day }
// Bir bileşeni seçmek ondan daha ince bileşenleri siler (yıl -> ay+gün, ay -> gün). Dolu bir ay/gün kutusundaki ×
// ile o bileşen silinebilir. Bilinmeyen bileşen asla
// doldurulmaz. "Bilmiyorum" her zaman alttaki çerçeveli düğmedir.
export function DatePickerSheet({
  visible,
  title,
  selected,
  min,
  max,
  allowPartial,
  onUnknown,
  onPick,
  onClose,
}: Props) {
  const today = todayLocal();

  const monthEnabled = (year: number, month: number) =>
    (year > min.year || (year === min.year && month >= min.month)) &&
    (year < max.year || (year === max.year && month <= max.month));
  const yearEnabled = (year: number) => year >= min.year && year <= max.year;
  const dayEnabled = (year: number, month: number, day: number) => {
    const date = { year, month, day };
    return compareDates(date, min) >= 0 && compareDates(date, max) <= 0;
  };

  const [draft, setDraft] = useState<DateParts3>(() => ({ ...selected }));
  const [active, setActive] = useState<Active>(() => initialActive(selected));

  // Her açılışta mevcut seçimle (yoksa boş kutularla) yeniden başlanır.
  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft({ ...selected });
      setActive(initialActive(selected));
    }
  }

  const { year, month, day } = draft;

  // Bir bileşeni seçmek, ondan DAHA İNCE bileşenleri siler: yıl değişince ay ve gün, ay değişince gün boşalır.
  // Böylece önceki (örn. varsayılan "bugün") ay/gün yeni yılla birleşip kullanıcının bilmediği bir tarih üretmez.
  function chooseYear(next: number) {
    setDraft({ year: next });
    setActive('month');
  }

  function chooseMonth(next: number) {
    if (year === undefined) return;
    setDraft({ year, month: next });
    setActive('day');
  }

  function chooseDay(next: number) {
    if (year === undefined || month === undefined) return;
    onPick({ year, month, day: next });
    onClose();
  }

  function clearMonth() {
    setDraft({ year });
    setActive('month');
  }

  function clearDay() {
    setDraft({ year, month });
    setActive('day');
  }

  // Dinamik kaydet düğmesi: tam olarak neyin kaydedileceğini söyler.
  const partialValue: PartialDate | null =
    year === undefined
      ? null
      : month === undefined
        ? { year }
        : day === undefined
          ? { year, month }
          : { year, month, day };
  const saveLabel = partialValue ? `${formatPartialDateTr(partialValue)} olarak kaydet` : 'Önce yıl seç'; // ekran okuyucu

  // Gün paneli için takvim (Pazartesi başlangıçlı)
  const calYear = year ?? today.year;
  const calMonth = month ?? 1;
  const offset = (new Date(calYear, calMonth - 1, 1).getDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array<null>(offset).fill(null),
    ...Array.from({ length: daysInMonth(calYear, calMonth) }, (_, i) => i + 1),
  ];
  const weeks = chunk(cells, 7);

  const years: number[] = [];
  for (let y = max.year; y >= min.year; y -= 1) years.push(y);

  const wells: { key: Active; label: string; value: string | null; enabled: boolean; clear?: () => void }[] = [
    { key: 'year', label: 'YIL', value: year !== undefined ? String(year) : null, enabled: true },
    {
      key: 'month',
      label: 'AY',
      value: month !== undefined ? monthNameTr(month) : null,
      enabled: year !== undefined,
      clear: allowPartial && month !== undefined ? clearMonth : undefined,
    },
    {
      key: 'day',
      label: 'GÜN',
      value: day !== undefined ? String(day) : null,
      enabled: year !== undefined && month !== undefined,
      clear: allowPartial && day !== undefined ? clearDay : undefined,
    },
  ];

  const hint = !allowPartial
    ? 'Başladığın günü seç.'
    : year === undefined
      ? 'Bildiğin kadarını seç. Önce yılı seçmen yeterli.'
      : 'Gün veya ay bilmiyorsan boş bırakıp kaydedebilirsin.';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropTouch} onPress={onClose} accessibilityLabel="Kapat" />

        <SafeAreaView edges={['bottom']} style={styles.sheet}>
          <View style={styles.handle} />

          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={16} tintColor={colors.muted} />
            </Pressable>
          </View>

          <View style={styles.wells}>
            {wells.map((well) => {
              const isActive = active === well.key;
              return (
                <View key={well.key} style={[styles.wellWrap, well.key === 'month' && styles.wellWide]}>
                  <Pressable
                    disabled={!well.enabled}
                    onPress={() => setActive(well.key)}
                    accessibilityRole="button"
                    accessibilityLabel={`${well.label === 'YIL' ? 'Yıl' : well.label === 'AY' ? 'Ay' : 'Gün'}: ${well.value ?? 'seçilmedi'}`}
                    accessibilityState={{ selected: isActive, disabled: !well.enabled }}
                    style={({ pressed }) => [
                      styles.well,
                      isActive && styles.wellActive,
                      !well.enabled && styles.wellDisabled,
                      pressed && well.enabled && styles.pressed,
                    ]}>
                    <Text style={[styles.wellLabel, isActive && styles.wellLabelActive]}>{well.label}</Text>
                    <Text
                      style={[styles.wellValue, !well.value && styles.wellValueEmpty]}
                      numberOfLines={1}
                      adjustsFontSizeToFit>
                      {well.value ?? '—'}
                    </Text>
                  </Pressable>
                  {/* Temizle düğmesi kutunun KARDEŞİdir (iç içe düğme olmaz; web'de geçersiz HTML olurdu). */}
                  {well.clear ? (
                    <Pressable
                      onPress={well.clear}
                      hitSlop={10}
                      accessibilityRole="button"
                      accessibilityLabel={`${well.label === 'AY' ? 'Ayı' : 'Günü'} temizle`}
                      style={styles.wellClear}>
                      <SymbolView
                        name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }}
                        size={18}
                        tintColor={colors.muted}
                      />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>

          <Text style={styles.hint}>{hint}</Text>

          <View style={styles.panel}>
            {active === 'year' ? (
              <ScrollView style={styles.panelScroll} showsVerticalScrollIndicator={false}>
                <View style={styles.grid}>
                  {chunk(years, 4).map((row, rowIndex) => (
                    <View key={rowIndex} style={styles.row}>
                      {row.map((y, cell) =>
                        y === null ? (
                          <View key={`empty-${cell}`} style={styles.spacer} />
                        ) : (
                          <Chip
                            key={y}
                            label={String(y)}
                            selected={y === year}
                            disabled={!yearEnabled(y)}
                            onPress={() => chooseYear(y)}
                          />
                        ),
                      )}
                    </View>
                  ))}
                </View>
              </ScrollView>
            ) : null}

            {active === 'month' && year !== undefined ? (
              <View style={styles.grid}>
                {chunk(
                  Array.from({ length: 12 }, (_, i) => i + 1),
                  3,
                ).map((row, rowIndex) => (
                  <View key={rowIndex} style={styles.row}>
                    {row.map((m) =>
                      m === null ? null : (
                        <Chip
                          key={m}
                          label={monthNameTr(m)}
                          selected={m === month}
                          disabled={!monthEnabled(year, m)}
                          tall
                          onPress={() => chooseMonth(m)}
                        />
                      ),
                    )}
                  </View>
                ))}
              </View>
            ) : null}

            {active === 'day' && year !== undefined && month !== undefined ? (
              <View style={styles.calendar}>
                <View style={styles.row}>
                  {WEEKDAYS.map((name) => (
                    <Text key={name} style={styles.weekday}>
                      {name}
                    </Text>
                  ))}
                </View>
                {weeks.map((week, weekIndex) => (
                  <View key={weekIndex} style={styles.dayRow}>
                    {week.map((d, cell) =>
                      d === null ? (
                        <View key={`empty-${cell}`} style={styles.dayCell} />
                      ) : (
                        <Pressable
                          key={d}
                          disabled={!dayEnabled(year, month, d)}
                          onPress={() => chooseDay(d)}
                          accessibilityRole="button"
                          accessibilityLabel={`${d} ${monthNameTr(month)} ${year}`}
                          accessibilityState={{ selected: d === day, disabled: !dayEnabled(year, month, d) }}
                          style={styles.dayCell}>
                          {({ pressed }) => (
                            <View
                              style={[
                                styles.day,
                                d === day && styles.daySelected,
                                year === today.year && month === today.month && d === today.day && d !== day && styles.dayToday,
                                !dayEnabled(year, month, d) && styles.dayDisabled,
                                pressed && styles.pressed,
                              ]}>
                              <Text style={[styles.dayText, d === day && styles.dayTextSelected]}>{d}</Text>
                            </View>
                          )}
                        </Pressable>
                      ),
                    )}
                  </View>
                ))}
              </View>
            ) : null}
          </View>

          <View style={styles.footer}>
            {onUnknown ? (
              <Pressable
                onPress={() => {
                  onUnknown();
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel="Bilmiyorum"
                style={({ pressed }) => [styles.unknown, !allowPartial && styles.unknownFull, pressed && styles.pressed]}>
                <SymbolView
                  name={{ ios: 'questionmark.circle', android: 'help', web: 'help' }}
                  size={18}
                  tintColor={colors.primary}
                />
                <Text style={styles.unknownText}>Bilmiyorum</Text>
              </Pressable>
            ) : null}

            {allowPartial ? (
              <Pressable
                disabled={!partialValue}
                onPress={() => {
                  if (!partialValue) return;
                  onPick(partialValue);
                  onClose();
                }}
                accessibilityRole="button"
                accessibilityLabel={saveLabel}
                accessibilityState={{ disabled: !partialValue }}
                style={({ pressed }) => [styles.save, !partialValue && styles.saveDisabled, pressed && styles.pressed]}>
                <Text style={styles.saveText} numberOfLines={1}>
                  {partialValue ? 'Kaydet' : 'Önce yıl seç'}
                </Text>
                {partialValue ? (
                  <Text style={styles.saveValue} numberOfLines={1}>
                    {formatPartialDateTr(partialValue)}
                  </Text>
                ) : null}
              </Pressable>
            ) : null}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Chip({
  label,
  selected,
  disabled = false,
  tall = false,
  onPress,
}: {
  label: string;
  selected: boolean;
  disabled?: boolean;
  tall?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [
        styles.chip,
        tall && styles.chipTall,
        selected && styles.chipSelected,
        disabled && styles.chipDisabled,
        pressed && !disabled && styles.pressed,
      ]}>
      <Text style={[styles.chipText, selected && styles.chipTextSelected]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(40,16,24,0.45)' },
  backdropTouch: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, paddingHorizontal: 4 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 24, color: colors.primary },
  close: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  wells: { flexDirection: 'row', gap: 8 },
  wellWrap: { flex: 1 },
  well: {
    flex: 1,
    minHeight: 68,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  wellWide: { flex: 1.5 },
  wellActive: { borderColor: colors.primary, backgroundColor: colors.tint },
  wellDisabled: { opacity: 0.45 },
  wellLabel: { fontFamily: fonts.bold, fontSize: 10.5, letterSpacing: 1, color: colors.muted },
  wellLabelActive: { color: colors.primary },
  wellValue: { fontFamily: fonts.serif, fontSize: 22, color: colors.primary },
  wellValueEmpty: { color: colors.border },
  wellClear: { position: 'absolute', top: 6, right: 6 },
  hint: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, paddingHorizontal: 4, paddingTop: 10, paddingBottom: 6 },
  panel: { height: PANEL_HEIGHT },
  panelScroll: { maxHeight: PANEL_HEIGHT },
  grid: { gap: 8, paddingTop: 2 },
  row: { flexDirection: 'row', gap: 8 },
  spacer: { flex: 1 },
  chip: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipTall: { minHeight: 56 },
  chipSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDisabled: { opacity: 0.3 },
  chipText: { fontFamily: fonts.sans, fontSize: 16, color: colors.text },
  chipTextSelected: { fontFamily: fonts.bold, color: colors.surface },
  calendar: { gap: 2 },
  weekday: { flex: 1, textAlign: 'center', fontFamily: fonts.bold, fontSize: 12, color: colors.muted, paddingBottom: 4 },
  dayRow: { flexDirection: 'row' },
  dayCell: { flex: 1, height: 40, alignItems: 'center', justifyContent: 'center' },
  day: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  daySelected: { backgroundColor: colors.primary },
  dayToday: { borderWidth: 1.5, borderColor: colors.primary },
  dayDisabled: { opacity: 0.25 },
  dayText: { fontFamily: fonts.sans, fontSize: 16, color: colors.text },
  dayTextSelected: { fontFamily: fonts.bold, color: colors.surface },
  pressed: { opacity: 0.7 },
  footer: { flexDirection: 'row', gap: 10, paddingTop: 12, paddingBottom: 14 },
  unknown: {
    flex: 1,
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  unknownFull: { flex: 1 },
  unknownText: { fontFamily: fonts.bold, fontSize: 16, color: colors.primary },
  save: {
    flex: 1.6,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: colors.primary,
  },
  saveDisabled: { opacity: 0.4 },
  saveText: { fontFamily: fonts.serif, fontSize: 18, color: colors.surface },
  saveValue: { fontFamily: fonts.sans, fontSize: 12, color: 'rgba(255,255,255,0.85)' },
});
