import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppButton } from '../components/AppButton';
import { colors, fonts } from '../theme/colors';
import { cropRequest, CropSource, finishCrop } from '../utils/coverPhoto';

// Kapak orani (genislik / yukseklik) ve kaydedilen kapagin genisligi (piksel).
const RATIO = 2 / 3;
const OUTPUT_WIDTH = 900;
const MAX_ZOOM = 5;

type Transform = { scale: number; x: number; y: number };

// Gorselin cerceveyi her zaman tamamen kaplamasi icin kaydirma sinirlanir.
function clampTransform(t: Transform, size: { width: number; height: number }, frame: { width: number; height: number }): Transform {
  const scale = Math.min(Math.max(t.scale, 1), MAX_ZOOM);
  const maxX = Math.max(0, (size.width * scale - frame.width) / 2);
  const maxY = Math.max(0, (size.height * scale - frame.height) / 2);
  return { scale, x: Math.min(Math.max(t.x, -maxX), maxX), y: Math.min(Math.max(t.y, -maxY), maxY) };
}

// Kapak kirpma: fotograf 2:3 kitap kapagi cercevesinin arkasinda durur; kullanici iki parmakla buyutur,
// tek parmakla kaydirir. "Kullan" cercevenin icindeki bolumu kirpar ve kucultup JPEG olarak kaydeder.
// Fotograf utils/coverPhoto uzerinden bellekte gelir ve sonuc oraya doner.
export default function CoverCropScreen() {
  const [source] = useState<CropSource | null>(() => cropRequest());
  const window = useWindowDimensions();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const finished = useRef(false);

  // Cerceve: ekran genisliginin cogu, yuksekligin yarisini gecmeyecek sekilde.
  const frameWidth = Math.min(window.width - 64, (window.height * 0.55) * RATIO);
  const frame = { width: frameWidth, height: frameWidth / RATIO };

  // Gorselin olcek 1'deki ekran boyutu: cerceveyi tamamen kaplar ("cover").
  const base = source ? Math.max(frame.width / source.width, frame.height / source.height) : 1;
  const size = source ? { width: source.width * base, height: source.height * base } : frame;

  const transform = useRef<Transform>({ scale: 1, x: 0, y: 0 });
  const start = useRef<Transform>({ scale: 1, x: 0, y: 0 });
  // Animated degerleri bir kez olusturulur; render sirasinda ref okunmaz (React Compiler kurali).
  const [scaleValue] = useState(() => new Animated.Value(1));
  const [xValue] = useState(() => new Animated.Value(0));
  const [yValue] = useState(() => new Animated.Value(0));

  function apply(next: Transform) {
    const clamped = clampTransform(next, size, frame);
    transform.current = clamped;
    scaleValue.setValue(clamped.scale);
    xValue.setValue(clamped.x);
    yValue.setValue(clamped.y);
  }

  // Kirpilacak fotograf yoksa (ornegin uygulama yeniden yuklendi) ekran kapanir.
  useEffect(() => {
    if (source === null) router.back();
  }, [source]);

  // Ekran sonuc bildirilmeden kapanirsa (geri hareketi) vazgecilmis sayilir.
  useEffect(
    () => () => {
      if (!finished.current) finishCrop(null);
    },
    [],
  );

  const pan = usePanGesture({
    runOnJS: true,
    onActivate: () => {
      start.current = transform.current;
    },
    onUpdate: (e) => {
      apply({ ...transform.current, x: start.current.x + e.translationX, y: start.current.y + e.translationY });
    },
  });
  const pinch = usePinchGesture({
    runOnJS: true,
    onActivate: () => {
      start.current = transform.current;
    },
    onUpdate: (e) => {
      apply({ ...transform.current, scale: start.current.scale * e.scale });
    },
  });
  const gesture = useSimultaneousGestures(pan, pinch);

  function cancel() {
    finished.current = true;
    finishCrop(null);
    router.back();
  }

  async function use() {
    if (source === null || saving) return;
    setSaving(true);
    setError('');
    try {
      // Ekran pikselinden fotograf pikseline: cercevenin gorsel merkezine gore konumu.
      const { scale, x, y } = transform.current;
      const toImage = 1 / (base * scale);
      const width = Math.min(source.width, frame.width * toImage);
      const height = Math.min(source.height, frame.height * toImage);
      const originX = Math.min(Math.max(source.width / 2 - x * toImage - width / 2, 0), source.width - width);
      const originY = Math.min(Math.max(source.height / 2 - y * toImage - height / 2, 0), source.height - height);

      const image = await ImageManipulator.manipulate(source.uri)
        .crop({ originX: Math.round(originX), originY: Math.round(originY), width: Math.round(width), height: Math.round(height) })
        .resize({ width: Math.min(OUTPUT_WIDTH, Math.round(width)) })
        .renderAsync();
      const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

      finished.current = true;
      finishCrop({ uri: result.uri, mimeType: 'image/jpeg', fileName: 'kapak.jpg' });
      router.back();
    } catch {
      setError('Fotoğraf kırpılamadı. Tekrar dene.');
      setSaving(false);
    }
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaView style={styles.screen}>
        <Text style={styles.title}>Kapağı yerleştir</Text>
        <Text style={styles.subtitle}>İki parmakla büyüt, kaydırarak kapağı çerçeveye oturt.</Text>

        <GestureDetector gesture={gesture}>
          <View style={styles.stage}>
            <View style={[styles.frame, frame]}>
              {source !== null ? (
                <Animated.Image
                  source={{ uri: source.uri }}
                  style={{
                    width: size.width,
                    height: size.height,
                    transform: [{ translateX: xValue }, { translateY: yValue }, { scale: scaleValue }],
                  }}
                />
              ) : null}
            </View>
          </View>
        </GestureDetector>

        <View style={styles.footer}>
          {error !== '' ? <Text style={styles.error}>{error}</Text> : null}
          <AppButton title="Kullan" onPress={() => void use()} loading={saving} />
          <Text style={styles.link} onPress={cancel} accessibilityRole="button">
            Vazgeç
          </Text>
        </View>
      </SafeAreaView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, backgroundColor: '#1E1A19' },
  title: { fontFamily: fonts.serif, fontSize: 27, color: colors.surface, textAlign: 'center', marginTop: 12 },
  subtitle: { fontFamily: fonts.sans, fontSize: 14, color: '#CFC7C5', textAlign: 'center', marginTop: 6, paddingHorizontal: 24 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  // Gorsel cerceveden tasar ama gorunmez (overflow hidden): kullanici yalnizca kapak olacak bolumu gorur.
  frame: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.surface,
    backgroundColor: '#000',
  },
  footer: { gap: 14, paddingHorizontal: 24, paddingBottom: 12 },
  error: { fontFamily: fonts.sans, fontSize: 14, color: '#F2B8B8', textAlign: 'center' },
  link: { color: colors.surface, fontWeight: '600', textDecorationLine: 'underline', textAlign: 'center', fontSize: 15 },
});
