import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { SymbolView } from 'expo-symbols';
import { ReactNode, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme/colors';
import { formatDateTr, fromJsDate, LocalDate, MIN_YEAR, toJsDate, todayLocal } from '../utils/dates';

type Props = {
  label: string;
  // null: tarih seçilmedi ("Tarih seç").
  value: LocalDate | null;
  onChange: (date: LocalDate | null) => void;
  // true: seçilen tarih silinebilir (örn. Okudum'da isteğe bağlı başlangıç tarihi).
  clearable?: boolean;
  // Seçilebilecek aralık. Varsayılan: 2000-01-01 ile bugün (backend gelecek tarihi reddeder).
  minDate?: LocalDate;
  maxDate?: LocalDate;
  disabled?: boolean;
  // Alanın altında kırmızı gösterilir.
  error?: string | null;
  // Etiketin altında küçük açıklama.
  hint?: string;
  // Tarih yokken düğmede yazan metin (varsayılan "Tarih seç"; örn. "Bilinmiyor").
  placeholder?: string;
  // Aynı kartın içinde, tarih satırının altında gösterilen ek içerik (örn. "hatırlamıyorum" anahtarı).
  // Böylece ek kontrol, ait olduğu tarih alanıyla görsel olarak tek grup olur. `disabled` yalnızca tarih
  // satırını soluklaştırır; ek içeriğin kendi durumunu çağıran belirler.
  footer?: ReactNode;
};

// Tarih alanı: etiket solda, tarih sağda.
//
// DİL: Ekranda görünen tarih HER ZAMAN uygulamanın kendi Türkçe biçimiyle yazılır ("1 Aralık 2026"),
// iOS'un sistem tarih metnine bağlı değildir. (iOS'un kompakt seçicisi tarihi kendi gösterir ve ay adlarını
// uygulamanın yerelleştirme paketine göre seçer; Expo Go'da bu İngilizce çıkabilir.) Seçim penceresi iOS'ta
// alttan açılan bir sayfadır: tekerlekli ("spinner") seçici, locale="tr-TR". Paketin dokümanına göre locale
// en güvenilir şekilde spinner görünümünde çalışır.
//
// KAYMA: Tarih { yıl, ay, gün } olarak tutulur; seçici Date döndürse de yerel gün okunur, UTC'ye çevrilmez.
//
// iOS: alttan açılan Türkçe seçim sayfası. Android: sistem tarih penceresi. Web: tarih seçici paketi web'i
// desteklemez; "Tarih seç" bugünü atar, seçili tarih yalnızca gösterilir.
export function DateField({
  label,
  value,
  onChange,
  clearable = false,
  minDate = { year: MIN_YEAR, month: 1, day: 1 },
  maxDate,
  disabled = false,
  error = null,
  hint,
  placeholder = 'Tarih seç',
  footer,
}: Props) {
  const max = maxDate ?? todayLocal();
  const minimumDate = toJsDate(minDate);
  const maximumDate = toJsDate(max);

  // iOS seçim sayfası
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LocalDate>(value ?? max);

  function openSheet() {
    setDraft(value ?? max);
    setOpen(true);
  }

  function commit() {
    onChange(draft);
    setOpen(false);
  }

  function openAndroid() {
    DateTimePickerAndroid.open({
      value: toJsDate(value ?? max),
      mode: 'date',
      minimumDate,
      maximumDate,
      onValueChange: (_event, date) => onChange(fromJsDate(date)),
    });
  }

  function handlePress() {
    if (Platform.OS === 'ios') openSheet();
    else if (Platform.OS === 'android') openAndroid();
    else onChange(value ?? max); // web: seçici yok
  }

  return (
    <View style={styles.wrapper}>
      <View style={[styles.card, error ? styles.cardError : null]}>
        <View style={[styles.row, disabled && styles.dim]}>
          <View style={styles.labels}>
            <Text style={styles.label}>{label}</Text>
            {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          </View>

          <View style={styles.controls}>
            <Pressable
              onPress={handlePress}
              disabled={disabled}
              accessibilityRole="button"
              accessibilityLabel={value ? `${label}: ${formatDateTr(value)}, değiştir` : `${label}: ${placeholder.toLowerCase()}`}
              style={({ pressed }) => [styles.pill, pressed && styles.pressed]}>
              <SymbolView
                name={{ ios: 'calendar', android: 'calendar_today', web: 'calendar_today' }}
                size={16}
                tintColor={colors.primary}
              />
              <Text style={styles.pillText}>{value ? formatDateTr(value) : placeholder}</Text>
            </Pressable>

            {clearable && value !== null && !disabled ? (
              <Text style={styles.clear} onPress={() => onChange(null)} accessibilityRole="button">
                Temizle
              </Text>
            ) : null}
          </View>
        </View>

        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {Platform.OS === 'ios' ? (
        <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
          <View style={styles.backdrop}>
            {/* Sayfanın dışına dokunmak seçimi iptal eder. */}
            <Pressable style={styles.backdropTouch} onPress={() => setOpen(false)} accessibilityLabel="Kapat" />

            <SafeAreaView edges={['bottom']} style={styles.sheet}>
              <View style={styles.sheetHeader}>
                <Text style={styles.sheetCancel} onPress={() => setOpen(false)} accessibilityRole="button">
                  Vazgeç
                </Text>
                <Text style={styles.sheetTitle} numberOfLines={1}>
                  {label}
                </Text>
                <Text style={styles.sheetDone} onPress={commit} accessibilityRole="button">
                  Tamam
                </Text>
              </View>

              <DateTimePicker
                value={toJsDate(draft)}
                mode="date"
                display="spinner"
                locale="tr-TR"
                minimumDate={minimumDate}
                maximumDate={maximumDate}
                onValueChange={(_event, date) => setDraft(fromJsDate(date))}
                themeVariant="light"
                textColor={colors.text}
                style={styles.spinner}
              />
            </SafeAreaView>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: 6 },
  // Kart: kenarlık ve arka plan burada; tarih satırı ve (varsa) alt içerik bu kartın içinde.
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    overflow: 'hidden',
  },
  cardError: { borderColor: '#A75A5A' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  footer: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  dim: { opacity: 0.6 },
  labels: { flexShrink: 1, gap: 2 },
  label: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  controls: { flexShrink: 0, alignItems: 'flex-end', gap: 4 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.tint,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  pillText: { fontFamily: fonts.sans, fontSize: 15, color: colors.primary },
  pressed: { opacity: 0.6 },
  clear: { fontFamily: fonts.sans, fontSize: 12, color: colors.primary, textDecorationLine: 'underline' },
  error: { fontFamily: fonts.sans, fontSize: 12, color: '#A75A5A', paddingHorizontal: 4 },
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  backdropTouch: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 4,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },
  sheetCancel: { fontFamily: fonts.sans, fontSize: 16, color: colors.muted },
  sheetTitle: { flex: 1, fontFamily: fonts.serif, fontSize: 18, color: colors.primary, textAlign: 'center' },
  sheetDone: { fontFamily: fonts.bold, fontSize: 16, color: colors.primary },
  spinner: { alignSelf: 'center', width: '100%' },
});
