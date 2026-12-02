// Yonetim ekrani bolumlerinin ortak parcalari: baslikli bolum, kaydet dugmesi ve alan bildirimi.

import { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { FieldKey, LibraryItemState } from '../../hooks/useLibraryItem';
import { colors, fonts } from '../../theme/colors';
import { Confirmation } from './ConfirmDialog';

// Her bolumun ihtiyaci olanlar. locked: arsivli kayit, hicbir sey degistirilemez.
export type SectionProps = {
  item: LibraryItemState;
  locked: boolean;
  ask: (confirmation: Confirmation) => void;
};

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

export const Hint = ({ children }: { children: ReactNode }) => <Text style={styles.hint}>{children}</Text>;

export function Notice({ item, field }: { item: LibraryItemState; field: FieldKey }) {
  const notice = item.notice;
  if (notice === null || notice.field !== field) return null;
  return (
    <Text style={[styles.notice, !notice.ok && styles.noticeError]} accessibilityLiveRegion="polite">
      {notice.text}
    </Text>
  );
}

type SaveButtonProps = {
  item: LibraryItemState;
  field: FieldKey;
  label: string;
  onPress: () => void;
  disabled?: boolean;
};

export function SaveButton({ item, field, label, onPress, disabled = false }: SaveButtonProps) {
  const inactive = disabled || item.saving !== null;
  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityState={{ disabled: inactive, busy: item.saving === field }}
      style={({ pressed }) => [styles.button, inactive && styles.inactive, pressed && styles.pressed]}>
      {item.saving === field ? (
        <ActivityIndicator color={colors.surface} />
      ) : (
        <Text style={styles.buttonText}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontFamily: fonts.serif, fontSize: 19, color: colors.primary },
  hint: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  notice: { fontFamily: fonts.bold, fontSize: 13, color: colors.secondary },
  noticeError: { color: '#A75A5A' },
  button: {
    minHeight: 44,
    minWidth: 96,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    backgroundColor: colors.primary,
  },
  inactive: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  buttonText: { fontFamily: fonts.bold, fontSize: 14, color: colors.surface },
});
