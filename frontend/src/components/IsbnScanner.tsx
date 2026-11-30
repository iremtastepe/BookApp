import { BarcodeScanningResult, CameraView, useCameraPermissions } from 'expo-camera';
import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, fonts } from '../theme/colors';
import { parseIsbnBarcode } from '../utils/isbn';
import { AppButton } from './AppButton';
import { BackButton } from './BackButton';

// Geçerli barkod okunamazsa bu süreden sonra ipucu gösterilir.
const HINT_AFTER_MS = 15000;
// "Bu bir kitap barkodu değil" uyarısının ekranda kalma süresi.
const NOT_ISBN_MS = 2500;

type Props = {
  // Geçerli bir ISBN-13 barkodu okunduğunda bir kez çağrılır.
  onScanned: (isbn: string) => void;
  // X düğmesi: tarama ekranından çıkar.
  onClose: () => void;
  // "ISBN'yi elle gir": elle ISBN girişine geçer. Verilmezse onClose çağrılır.
  onManual?: () => void;
};

function RoundButton({ icon, label, onPress }: { icon: SymbolViewProps['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} hitSlop={10} style={styles.round}>
      <SymbolView name={icon} size={22} tintColor={colors.surface} />
    </Pressable>
  );
}

// Kamerayla kitabın arkasındaki ISBN barkodunu tarar. Kamera yalnızca bu bileşen açıkken çalışır.
export function IsbnScanner({ onScanned, onClose, onManual }: Props) {
  const handleManual = onManual ?? onClose;
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [notIsbn, setNotIsbn] = useState(false);

  // İlk geçerli okumadan sonra gelen okumalar yok sayılır (tekrar arama yapılmasın).
  const handled = useRef(false);

  const granted = permission?.granted === true;

  useEffect(() => {
    if (!granted) return;
    const timer = setTimeout(() => setShowHint(true), HINT_AFTER_MS);
    return () => clearTimeout(timer);
  }, [granted]);

  useEffect(() => {
    if (!notIsbn) return;
    const timer = setTimeout(() => setNotIsbn(false), NOT_ISBN_MS);
    return () => clearTimeout(timer);
  }, [notIsbn]);

  function handleBarcode({ data }: BarcodeScanningResult) {
    if (handled.current) return;

    const isbn = parseIsbnBarcode(data);
    if (isbn === null) {
      setNotIsbn(true); // mağaza barkodu veya yanlış okuma: sessizce okumaya devam edilir
      return;
    }

    handled.current = true;
    onScanned(isbn);
  }

  async function handleOpenSettings() {
    try {
      await Linking.openSettings();
    } catch {}
  }

  // İzin durumu henüz okunuyor.
  if (permission === null) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  // İzin yok: açıklama ve izin isteme veya Ayarlar'a yönlendirme. Her durumda elle girişe dönülebilir.
  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionScreen}>
        <View style={styles.permissionNav}>
          <BackButton onPress={onClose} />
        </View>
        <View style={styles.permissionContent}>
          <SymbolView
            name={{ ios: 'camera', android: 'photo_camera', web: 'photo_camera' }}
            size={56}
            tintColor={colors.primary}
          />
          <Text style={styles.permissionTitle}>Kamera izni gerekli</Text>
          <Text style={styles.permissionText}>
            {permission.canAskAgain
              ? 'Kitabın ISBN barkodunu taramak için Lunera\'nın kameraya erişmesine izin ver.'
              : 'Kamera izni kapalı. Barkod taramak için Ayarlar\'dan Lunera\'ya kamera izni vermelisin.'}
          </Text>

          <View style={styles.permissionActions}>
            {permission.canAskAgain ? (
              <AppButton title="Kameraya İzin Ver" onPress={() => void requestPermission()} />
            ) : (
              <AppButton title="Ayarları Aç" onPress={() => void handleOpenSettings()} />
            )}
            <Text style={styles.link} onPress={handleManual}>
              ISBN&apos;yi elle gir
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.camera}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        enableTorch={torch}
        barcodeScannerSettings={{ barcodeTypes: ['ean13'] }}
        onBarcodeScanned={handleBarcode}
      />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <View style={styles.topRow}>
          <RoundButton icon={{ ios: 'xmark', android: 'close', web: 'close' }} label="Taramayı kapat" onPress={onClose} />
          <RoundButton
            icon={
              torch
                ? { ios: 'flashlight.on.fill', android: 'flashlight_on', web: 'flashlight_on' }
                : { ios: 'flashlight.off.fill', android: 'flashlight_off', web: 'flashlight_off' }
            }
            label={torch ? 'Feneri kapat' : 'Feneri aç'}
            onPress={() => setTorch((on) => !on)}
          />
        </View>

        <View style={styles.frameArea} pointerEvents="none">
          <View style={styles.frame} />
        </View>

        <View style={styles.bottom}>
          <View style={styles.pill}>
            <Text style={styles.pillText}>
              {notIsbn
                ? 'Bu bir kitap ISBN barkodu değil. Kitabın arkasındaki barkodu tara.'
                : 'Kitabın arkasındaki ISBN barkodunu çerçeveye hizala.'}
            </Text>
            {showHint && !notIsbn && (
              <Text style={styles.pillSubText}>Okunmuyor mu? Işığı artır veya fener kullan.</Text>
            )}
          </View>
          <Text style={styles.manual} onPress={handleManual}>
            ISBN&apos;yi elle gir
          </Text>
        </View>
      </SafeAreaView>
    </View>
  );
}

const overlayBackground = 'rgba(0,0,0,0.55)';

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  camera: { flex: 1, backgroundColor: '#000' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 8 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: overlayBackground,
    alignItems: 'center',
    justifyContent: 'center',
  },
  frameArea: { alignItems: 'center', justifyContent: 'center' },
  frame: {
    width: '84%',
    aspectRatio: 1.7,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: colors.surface,
  },
  bottom: { alignItems: 'center', gap: 14, paddingHorizontal: 24, paddingBottom: 24 },
  pill: { backgroundColor: overlayBackground, borderRadius: 14, paddingVertical: 10, paddingHorizontal: 16, gap: 4 },
  pillText: { fontFamily: fonts.sans, fontSize: 14, color: colors.surface, textAlign: 'center' },
  pillSubText: { fontFamily: fonts.sans, fontSize: 12, color: '#E6D9D9', textAlign: 'center' },
  manual: {
    fontFamily: fonts.bold,
    fontSize: 15,
    color: colors.surface,
    textDecorationLine: 'underline',
    paddingVertical: 4,
  },
  permissionScreen: { flex: 1, backgroundColor: colors.background },
  permissionNav: { paddingHorizontal: 20, paddingTop: 4 },
  permissionContent: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  permissionTitle: { fontFamily: fonts.serif, fontSize: 26, color: colors.primary, textAlign: 'center' },
  permissionText: { fontFamily: fonts.sans, fontSize: 15, color: colors.text, textAlign: 'center', lineHeight: 22 },
  permissionActions: { alignSelf: 'stretch', gap: 18, marginTop: 12 },
  link: {
    color: colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
    textAlign: 'center',
    fontSize: 15,
  },
});
