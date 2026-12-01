import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme/colors';
import {
  choiceValue,
  DateChoice,
  formatPartialDateTr,
  LocalDate,
  MIN_YEAR,
  pickPartial,
  setUnknown,
  todayLocal,
} from '../utils/dates';
import { DatePickerSheet } from './DatePickerSheet';

type Props = {
  label: string;
  // Etiketin altında küçük açıklama (örn. "İsteğe bağlı").
  caption?: string;
  icon: SymbolViewProps['name'];
  choice: DateChoice;
  onChange: (choice: DateChoice) => void;
  // true: bildiği kadarını seçebilir (gün, ay·yıl veya yalnızca yıl) - başlangıç ve bitiş tarihi.
  // false: yalnızca tam gün.
  allowPartial?: boolean;
  // Seçilebilecek aralık. Varsayılan: 2000-01-01 ile bugün (backend gelecek tarihi reddeder).
  minDate?: LocalDate;
  maxDate?: LocalDate;
  // true: satırın tamamı kapalı (örn. istek sürerken veya durum kaydedildikten sonra).
  disabled?: boolean;
  // Satırın altında ince ayırıcı çizgi.
  divider?: boolean;
};

// Tarih satırı: solda simge + ad, sağda seçilen değer ("3 Mayıs 2023", "Mayıs 2023", "2023", "Bilmiyorum" ya da
// "Seç"). Ana formda hassasiyet seçeneği veya anahtar YOKTUR: satıra dokununca tek bir seçim sayfası açılır
// (DatePickerSheet); "Bilmiyorum" o sayfadaki çerçeveli düğmedir. Bilinmeyen gün/ay uydurulmaz.
export function DateField({
  label,
  caption,
  icon,
  choice,
  onChange,
  allowPartial = false,
  minDate = { year: MIN_YEAR, month: 1, day: 1 },
  maxDate,
  disabled = false,
  divider = false,
}: Props) {
  const max = maxDate ?? todayLocal();
  const [open, setOpen] = useState(false);

  const value = choiceValue(choice);
  const unknown = choice.unknown;
  const valueText = unknown ? 'Bilmiyorum' : value ? formatPartialDateTr(value) : 'Seç';
  const rowDisabled = disabled;

  return (
    <View style={[styles.wrapper, divider && styles.divider]}>
      <Pressable
        onPress={() => setOpen(true)}
        disabled={rowDisabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${unknown ? 'bilinmiyor' : (value ? formatPartialDateTr(value) : 'seçilmedi')}, değiştir`}
        accessibilityState={{ disabled: rowDisabled }}
        style={({ pressed }) => [styles.row, rowDisabled && styles.dim, pressed && styles.pressed]}>
        <View style={styles.iconCircle}>
          <SymbolView name={icon} size={20} tintColor={colors.primary} />
        </View>

        <View style={styles.labels}>
          <Text style={styles.label}>{label}</Text>
          {caption ? <Text style={styles.caption}>{caption}</Text> : null}
        </View>

        <View style={[styles.value, (unknown || !value) && styles.valueMuted]}>
          <Text style={[styles.valueText, (unknown || !value) && styles.valueTextMuted]} numberOfLines={1}>
            {valueText}
          </Text>
          <SymbolView
            name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }}
            size={14}
            tintColor={unknown || !value ? colors.muted : colors.primary}
          />
        </View>
      </Pressable>

      <DatePickerSheet
        visible={open}
        title={label}
        selected={value}
        min={minDate}
        max={max}
        allowPartial={allowPartial}
        onUnknown={disabled ? undefined : () => onChange(setUnknown(choice, true))}
        onPick={(picked) => onChange(pickPartial(choice, picked))}
        onClose={() => setOpen(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {},
  divider: { borderBottomWidth: 1, borderBottomColor: colors.border },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dim: { opacity: 0.55 },
  pressed: { opacity: 0.65 },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.tint,
  },
  labels: { flex: 1, gap: 1 },
  label: { fontFamily: fonts.bold, fontSize: 15, color: colors.text },
  caption: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  value: {
    flexShrink: 1,
    maxWidth: '52%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: colors.tint,
  },
  valueMuted: { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border },
  valueText: { flexShrink: 1, fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  valueTextMuted: { fontFamily: fonts.sans, color: colors.muted },
});
