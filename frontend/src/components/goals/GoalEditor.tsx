// Hedef belirleme karti (ekranda her zaman acik). Ortada buyuk sayi: eksi / arti ile birer birer degisir ya da
// dogrudan yazilir. Altinda hazir hedefler ("Ayda 1", "Haftada 1" ...), secilen hedefin aylik karsiligi ve
// Kaydet dugmesi. Kaydet, hedefi backend'e yazar (PUT = olustur ya da guncelle).

import * as Haptics from 'expo-haptics';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { ApiError } from '../../api/ApiError';
import { goalPresets, MAX_TARGET, MIN_TARGET, monthlyTarget, saveGoal, targetPace } from '../../api/goals';
import { AnnualReadingGoalDto } from '../../api/types';
import { colors, fonts } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { AppButton } from '../AppButton';
import { Card, CardHeader } from './parts';

const DEFAULT_TARGET = 24;

type Props = {
  year: number;
  current: number | null; // kayitli hedef (yoksa null)
  onSaved: (goal: AnnualReadingGoalDto) => void;
};

const tick = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};

export function GoalEditor({ year, current, onSaved }: Props) {
  const [text, setText] = useState(String(current ?? DEFAULT_TARGET));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState(false);

  // Yil veya kayitli hedef degisince kutu ona doner (ornegin baska yila gecilince).
  const [source, setSource] = useState({ year, current });
  if (source.year !== year || source.current !== current) {
    setSource({ year, current });
    setText(String(current ?? DEFAULT_TARGET));
    setError(null);
    if (source.year !== year) setSavedNote(false);
  }

  const value = Number.parseInt(text, 10);
  const valid = Number.isFinite(value) && value >= MIN_TARGET && value <= MAX_TARGET;
  const unchanged = valid && value === current;

  function change(next: string) {
    setText(next);
    setError(null);
    setSavedNote(false);
  }

  function step(delta: number) {
    const base = Number.isFinite(value) ? value : DEFAULT_TARGET;
    const next = Math.max(MIN_TARGET, Math.min(MAX_TARGET, base + delta));
    if (next !== value) tick();
    change(String(next));
  }

  async function save() {
    if (!valid) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveGoal(year, value);
      if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSavedNote(true);
      onSaved(saved);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Hedef kaydedilemedi. Lütfen tekrar dene.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader
        icon={{ ios: 'flag', android: 'flag', web: 'flag' }}
        title={current === null ? `${year} Hedefini Belirle` : `${year} Hedefini Değiştir`}
      />
      <Text style={styles.question}>Bu yıl kaç kitap okumak istiyorsun?</Text>

      <View style={styles.stepper}>
        <RoundButton icon="minus" label="Bir azalt" disabled={valid && value <= MIN_TARGET} onPress={() => step(-1)} />
        <View style={styles.valueBox}>
          <TextInput
            value={text}
            onChangeText={(t) => change(t.replace(/[^0-9]/g, ''))}
            keyboardType="number-pad"
            returnKeyType="done"
            maxLength={4}
            selectTextOnFocus
            style={styles.valueInput}
            accessibilityLabel="Hedef kitap sayısı"
          />
          <Text style={styles.valueUnit}>kitap</Text>
        </View>
        <RoundButton icon="plus" label="Bir artır" disabled={valid && value >= MAX_TARGET} onPress={() => step(1)} />
      </View>

      <Text style={[styles.pace, !valid && styles.paceError]}>
        {valid ? `${targetPace(value)} · aylık hedefin ${monthlyTarget(value)}` : `Hedef ${MIN_TARGET} ile ${MAX_TARGET} arasında olmalı.`}
      </Text>

      <View style={styles.presets}>
        {goalPresets.map((p) => {
          const selected = valid && value === p.target;
          return (
            <Pressable
              key={p.target}
              onPress={() => {
                tick();
                change(String(p.target));
              }}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={({ pressed }) => [styles.preset, selected && styles.presetSelected, pressed && styles.pressed]}>
              <Text style={[styles.presetValue, selected && styles.presetValueSelected]}>{p.target}</Text>
              <Text style={[styles.presetHint, selected && styles.presetHintSelected]} numberOfLines={1} adjustsFontSizeToFit>
                {p.hint}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {error !== null ? <Text style={styles.error}>{error}</Text> : null}
      {savedNote && unchanged ? <Text style={styles.saved}>✓ Hedefin kaydedildi.</Text> : null}

      <AppButton title={current === null ? 'Hedefi Kaydet' : 'Hedefi Güncelle'} onPress={save} loading={saving} disabled={!valid || unchanged} />
    </Card>
  );
}

function RoundButton({ icon, label, disabled, onPress }: { icon: 'minus' | 'plus'; label: string; disabled: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.round, disabled && styles.roundDisabled, pressed && styles.pressed]}>
      <SymbolView name={{ ios: icon, android: icon === 'plus' ? 'add' : 'remove', web: icon === 'plus' ? 'add' : 'remove' }} size={24} tintColor={colors.primary} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.8, transform: [{ scale: 0.96 }] },
  question: { fontFamily: fonts.sans, fontSize: 14, color: colors.muted, marginTop: -6 },

  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 22 },
  round: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    borderWidth: 1.5,
    borderColor: woodTones.brass,
  },
  roundDisabled: { opacity: 0.35 },
  valueBox: { alignItems: 'center', minWidth: 120 },
  valueInput: {
    fontFamily: fonts.serifBold,
    fontSize: 64,
    color: palette.wine,
    textAlign: 'center',
    minWidth: 120,
    paddingVertical: 0,
    fontVariant: ['lining-nums'],
  },
  valueUnit: { fontFamily: fonts.italic, fontSize: 14, color: colors.muted },

  pace: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary, textAlign: 'center' },
  paceError: { color: palette.danger },

  presets: { flexDirection: 'row', gap: 6 },
  preset: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 9,
    paddingHorizontal: 2,
    borderRadius: 14,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
  },
  presetSelected: { backgroundColor: colors.primary, borderColor: colors.primary },
  presetValue: { fontFamily: fonts.serifBold, fontSize: 21, color: colors.primary, fontVariant: ['lining-nums'] },
  presetValueSelected: { color: '#F4E8D4' },
  presetHint: { fontFamily: fonts.sans, fontSize: 10, color: colors.muted },
  presetHintSelected: { color: 'rgba(244,232,212,0.85)' },

  error: { fontFamily: fonts.sans, fontSize: 13, color: palette.danger, textAlign: 'center' },
  saved: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary, textAlign: 'center' },
});
