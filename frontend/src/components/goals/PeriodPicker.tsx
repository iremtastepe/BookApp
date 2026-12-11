// Yil / ay secici. Ekranda "2026 ⌄" ya da "Aralık 2026 ⌄" gibi bir dugme gorunur; dokununca alttan bir sayfa
// acilir. Yil kipinde yillar izgara halinde; ay kipinde ustte yil seridi, altinda 12 ay. Gelecekteki aylar
// secilemez. Secim yapilinca sayfa kapanir.

import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '../../theme/colors';
import { palette } from '../../theme/tokens';
import { monthNameTr } from '../../utils/dates';
import type { YearMonth } from './GoalOverview';

type Props = {
  mode: 'year' | 'month';
  value: YearMonth; // yil kipinde yalnizca year kullanilir
  minYear: number;
  max: YearMonth; // secilebilen en son yil / ay
  compact?: boolean; // kart basligindaki kucuk dugme
  filled?: boolean; // ana renkle dolu dugme (Istatistikler'deki "Okuma Analizlerim" basligi)
  onChange: (value: YearMonth) => void;
};

export function PeriodPicker({ mode, value, minYear, max, compact = false, filled = false, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const [draftYear, setDraftYear] = useState(value.year);

  const label = mode === 'year' ? String(value.year) : compact ? monthNameTr(value.month) : `${monthNameTr(value.month)} ${value.year}`;
  const years = Array.from({ length: max.year - minYear + 1 }, (_, i) => max.year - i);

  function show() {
    setDraftYear(value.year);
    setOpen(true);
  }

  function pick(next: YearMonth) {
    onChange(next);
    setOpen(false);
  }

  return (
    <>
      <Pressable
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={`${label}, değiştirmek için dokun`}
        style={({ pressed }) => [compact ? styles.buttonCompact : styles.button, filled && styles.buttonFilled, pressed && styles.pressed]}>
        <Text style={[compact ? styles.buttonTextCompact : styles.buttonText, filled && styles.buttonTextFilled]} numberOfLines={1}>
          {label}
        </Text>
        <SymbolView
          name={{ ios: 'chevron.down', android: 'expand_more', web: 'expand_more' }}
          size={compact ? 13 : 16}
          tintColor={filled ? palette.paper : colors.text}
        />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.backdrop}>
          <Pressable style={styles.backdropTouch} onPress={() => setOpen(false)} accessibilityLabel="Kapat" />
          <SafeAreaView edges={['bottom']} style={styles.sheet}>
            <View style={styles.handle} />
            <View style={styles.header}>
              <Text style={styles.title}>{mode === 'year' ? 'Yıl seç' : 'Ay seç'}</Text>
              <Pressable onPress={() => setOpen(false)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Kapat" style={styles.close}>
                <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} size={16} tintColor={colors.muted} />
              </Pressable>
            </View>

            {mode === 'year' ? (
              <ScrollView style={styles.yearScroll} contentContainerStyle={styles.grid}>
                {years.map((y) => (
                  <Cell key={y} label={String(y)} selected={y === value.year} onPress={() => pick({ year: y, month: value.month })} />
                ))}
              </ScrollView>
            ) : (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.yearStrip}>
                  {years.map((y) => (
                    <Pressable
                      key={y}
                      onPress={() => setDraftYear(y)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: y === draftYear }}
                      style={[styles.chip, y === draftYear && styles.chipSelected]}>
                      <Text style={[styles.chipText, y === draftYear && styles.chipTextSelected]}>{y}</Text>
                    </Pressable>
                  ))}
                </ScrollView>
                <View style={styles.grid}>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                    const future = draftYear > max.year || (draftYear === max.year && m > max.month);
                    return (
                      <Cell
                        key={m}
                        label={monthNameTr(m)}
                        selected={draftYear === value.year && m === value.month}
                        disabled={future}
                        onPress={() => pick({ year: draftYear, month: m })}
                      />
                    );
                  })}
                </View>
              </>
            )}
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

function Cell({ label, selected, disabled = false, onPress }: { label: string; selected: boolean; disabled?: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      style={({ pressed }) => [styles.cell, selected && styles.cellSelected, disabled && styles.cellDisabled, pressed && styles.pressed]}>
      <Text style={[styles.cellText, selected && styles.cellTextSelected]} numberOfLines={1} adjustsFontSizeToFit>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.75 },

  button: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: 8,
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  buttonText: { fontFamily: fonts.serifBold, fontSize: 24, color: colors.text, fontVariant: ['lining-nums'] },
  buttonCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: palette.cream,
  },
  buttonTextCompact: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  buttonFilled: { backgroundColor: colors.primary, borderColor: colors.primary },
  buttonTextFilled: { color: palette.paper },

  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(40,16,24,0.45)' },
  backdropTouch: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  sheet: { backgroundColor: colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16, gap: 12 },
  handle: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 },
  title: { fontFamily: fonts.serif, fontSize: 27, color: colors.primary },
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

  yearScroll: { maxHeight: 300 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cellSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  cellDisabled: { opacity: 0.3 },
  cellText: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, fontVariant: ['lining-nums'] },
  cellTextSelected: { fontFamily: fonts.bold, color: '#FBF4E8' },

  yearStrip: { gap: 8, paddingHorizontal: 2 },
  chip: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: palette.cream },
  chipSelected: { backgroundColor: colors.primary },
  chipText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text, fontVariant: ['lining-nums'] },
  chipTextSelected: { color: '#FBF4E8' },
});
