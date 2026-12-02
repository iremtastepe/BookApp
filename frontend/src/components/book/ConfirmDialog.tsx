import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../../theme/colors';

export type Confirmation = {
  title: string;
  lines: string[];
  confirmLabel: string;
  onConfirm: () => void;
};

// Veri silen veya uzerine yazan islemlerden once acilan onay penceresi. "Vazgec" hicbir istek gondermez.
// React Native'in Alert'i web'de calismadigi icin ayri bir bilesendir.
export function ConfirmDialog({ request, onClose }: { request: Confirmation | null; onClose: () => void }) {
  return (
    <Modal visible={request !== null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        {request !== null ? (
          <View style={styles.card} accessibilityViewIsModal>
            <Text style={styles.title} accessibilityRole="header">
              {request.title}
            </Text>
            {request.lines.map((line) => (
              <Text key={line} style={styles.line}>
                • {line}
              </Text>
            ))}
            <View style={styles.actions}>
              <Pressable onPress={onClose} accessibilityRole="button" style={styles.button}>
                <Text style={styles.cancelText}>Vazgeç</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  onClose();
                  request.onConfirm();
                }}
                accessibilityRole="button"
                style={[styles.button, styles.confirm]}>
                <Text style={styles.confirmText}>{request.confirmLabel}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 24, backgroundColor: 'rgba(47,43,42,0.5)' },
  card: { backgroundColor: colors.background, borderRadius: 22, padding: 20, gap: 10 },
  title: { fontFamily: fonts.serif, fontSize: 21, color: colors.primary },
  line: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.text },
  actions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  button: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  confirm: { backgroundColor: colors.primary, borderColor: colors.primary },
  cancelText: { fontFamily: fonts.bold, fontSize: 14, color: colors.text },
  confirmText: { fontFamily: fonts.bold, fontSize: 14, color: colors.surface },
});
