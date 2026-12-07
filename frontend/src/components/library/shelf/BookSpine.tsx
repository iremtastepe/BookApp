import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { ReadingStatus, UserBookDto } from '../../../api/types';
import { useCoverTone } from '../../../hooks/useCoverTone';
import { fonts } from '../../../theme/colors';
import { palette, woodTones } from '../../../theme/tokens';
import {
  authorSurname,
  CoverlessStyle,
  fitTitle,
  SpineMetrics,
  titleCapacity,
  titleLength,
  TWO_LINE_WIDTH,
} from '../../../utils/bookshelf';
import { bookLabel, isActiveFavorite } from '../bookInfo';

const LABEL_PAPER = '#F3E9DA';
const LINEN = '#E3D6C3';
const TITLE_TOP = 16; // basligin basladigi yer (ust seritlerin altinda)
const PAGES = '#EEE3CF';
const RIBBON_READING = '#B3263F';
const RIBBON_NEXT = '#D9B979'; // ustten gorunen sayfa kenarlari

type Props = {
  book: UserBookDto;
  metrics: SpineMetrics;
  scale: number;
  onPress: (book: UserBookDto) => void;
};

type Look =
  | { kind: 'pending' } // kapak renkleri hesaplaniyor
  | { kind: 'cover'; background: string; text: string; accent: string; label: boolean }
  | { kind: 'coverless'; style: CoverlessStyle; background: string; text: string };

function useLook(book: UserBookDto, metrics: SpineMetrics): Look {
  const tone = useCoverTone(book.coverImageUrl);
  if (tone === undefined) return { kind: 'pending' };
  if (tone === 'none') return { kind: 'coverless', style: metrics.coverless, ...metrics.palette };
  return { kind: 'cover', ...tone };
}

function Crescent({ color, size }: { color: string; size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 20 20">
      <Path d="M13 2 A9 9 0 1 0 13 18 A7 7 0 1 1 13 2 Z" fill={color} />
    </Svg>
  );
}

// Sirtin zemini ve suslemesi. Kapakli kitapta yalnizca kapak rengi ve ince seritler vardir (kapakta olmayan
// desen eklenmez); kapaksiz kitapta Lunera'nin uc cilt tasarimindan biri kullanilir.
function SpineArt({ look, width, height }: { look: Look; width: number; height: number }) {
  if (look.kind === 'pending') return null;

  if (look.kind === 'cover') {
    return (
      <>
        <View style={[styles.line, { top: 6, backgroundColor: look.accent }]} />
        <View style={[styles.line, { bottom: 6, backgroundColor: look.accent }]} />
        {look.label ? <View style={[styles.label, { top: TITLE_TOP - 4, bottom: 22 }]} /> : null}
      </>
    );
  }

  const gilt = woodTones.gilt;
  switch (look.style) {
    case 'leather':
      return (
        <>
          {[12, 20].map((top) => (
            <View key={top} style={[styles.ridge, { top }]} />
          ))}
          {[16, 24].map((bottom) => (
            <View key={bottom} style={[styles.ridge, { bottom }]} />
          ))}
        </>
      );
    case 'label':
      return (
        <>
          <View style={[styles.line, { top: 6, backgroundColor: gilt }]} />
          <View style={[styles.line, { bottom: 6, backgroundColor: gilt }]} />
          <View style={[styles.label, { top: TITLE_TOP - 4, bottom: 22 }]} />
        </>
      );
    default:
      return (
        <>
          <View style={[styles.band, { top: 6, backgroundColor: gilt }]} />
          <View style={[styles.line, { top: 11, backgroundColor: gilt }]} />
          <View style={[styles.line, { bottom: 11, backgroundColor: gilt }]} />
          <View style={[styles.band, { bottom: 6, backgroundColor: gilt }]} />
          {width >= 26 && height >= 120 ? (
            <View style={styles.crescent}>
              <Crescent color={gilt} size={9} />
            </View>
          ) : null}
        </>
      );
  }
}

// Rafta duran tek kitabin sirti. Sirtta yalnizca kitabin kendi adi (ve yer varsa yazarinin soyadi) yazar.
// Baslik asagidan yukari okunur; sigmayan baslik kucultulmez, kelime sinirinda "…" ile biter. Tam baslik ve
// yazar ekran okuyucu etiketinde her zaman yer alir.
export const BookSpine = memo(function BookSpine({ book, metrics, scale, onPress }: Props) {
  const { width, fontSize } = metrics;
  // Raf hafif yukaridan gorulur: kitabin ust yuzu (cilt kenarlari ve sayfalar) ince bir serit olarak gorunur.
  const top = Math.max(3, Math.round(4 * scale));
  const height = metrics.height - top;
  const look = useLook(book, metrics);
  const reduceMotion = useReducedMotion();
  const lift = useSharedValue(0);
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -8 * lift.value }] }));

  const background =
    look.kind === 'pending' ? LINEN : look.background;
  const onLabel = (look.kind === 'cover' && look.label) || (look.kind === 'coverless' && look.style === 'label');
  const ink =
    look.kind === 'pending' || onLabel
      ? palette.wine
      : look.kind === 'coverless' && look.style === 'leather' && look.text.startsWith('#F')
        ? woodTones.brassLight
        : look.text;

  // Baslik yerlesimi: iki satira yer varsa ve baslik tek satira sigiyorsa ikinci satirda yazar durur.
  const length = titleLength(height);
  const lines = width >= Math.round(TWO_LINE_WIDTH * scale) ? 2 : 1;
  const oneLine = titleCapacity(length, fontSize, 1);
  const surname = authorSurname(book.author);
  const showAuthor = lines === 2 && book.title.trim().length <= oneLine && surname !== '';
  const title = fitTitle(book.title, showAuthor ? oneLine : titleCapacity(length, fontSize, lines));
  const boxHeight = width - 6;

  function press() {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    onPress(book);
  }

  return (
    <Pressable
      onPress={press}
      onPressIn={() => {
        if (!reduceMotion) lift.value = withTiming(1, { duration: 120 });
      }}
      onPressOut={() => {
        lift.value = withTiming(0, { duration: 200 });
      }}
      accessibilityRole="button"
      accessibilityLabel={bookLabel(book)}
      style={{ marginRight: 2 }}>
      <Animated.View style={[{ width, height: height + top }, liftStyle]}>
        <View style={[styles.top, { height: top + 1, backgroundColor: background }]}>
          <View style={styles.pages} />
          <View style={styles.topShade} />
        </View>
        <View style={[styles.body, { width, height, backgroundColor: background }]}>
          <SpineArt look={look} width={width} height={height} />

          <View
            style={[
              styles.titleBox,
              { width: length, height: boxHeight, left: (width - length) / 2, top: TITLE_TOP + length / 2 - boxHeight / 2 },
            ]}>
            <Text
              style={[styles.title, { color: ink, fontSize }]}
              numberOfLines={showAuthor ? 1 : lines}
              ellipsizeMode="tail"
              allowFontScaling={false}>
              {title}
            </Text>
            {showAuthor ? (
              <Text style={[styles.author, { color: ink, fontSize: Math.round(fontSize * 0.66) }]} numberOfLines={1} allowFontScaling={false}>
                {surname}
              </Text>
            ) : null}
          </View>

          {/* Yuvarlak sirt: kenarlar golgede, sol ucte isik parlamasi; dibi rafin golgesinde. */}
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0.32)', 'rgba(255,248,235,0.2)', 'rgba(255,248,235,0.05)', 'rgba(0,0,0,0.08)', 'rgba(0,0,0,0.42)']}
            locations={[0, 0.16, 0.42, 0.74, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            pointerEvents="none"
            colors={['rgba(0,0,0,0.12)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(20,8,2,0.35)']}
            locations={[0, 0.08, 0.82, 1]}
            style={StyleSheet.absoluteFill}
          />

          {isActiveFavorite(book) ? (
            <View style={styles.favorite}>
              <SymbolView name={{ ios: 'star.fill', android: 'star', web: 'star' }} size={9} tintColor={woodTones.brassLight} />
            </View>
          ) : null}
        </View>

        {/* Kurdele ayrac: Okuyorum (bordo) ve Sırada (altin) kitaplarin ustunden sarkar. */}
        {book.status === ReadingStatus.Reading || book.status === ReadingStatus.NextUp ? (
          <View style={[styles.ribbon, { backgroundColor: book.status === ReadingStatus.Reading ? RIBBON_READING : RIBBON_NEXT }]} />
        ) : null}
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  body: {
    overflow: 'hidden',
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderTopWidth: 0,
    borderColor: 'rgba(30,10,4,0.55)',
  },
  // Ust yuz: iki yanda cilt kartonu, ortada sayfalar.
  top: {
    marginBottom: -1,
    overflow: 'hidden',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: 'rgba(30,10,4,0.55)',
  },
  pages: {
    position: 'absolute',
    left: 1.5,
    right: 1.5,
    top: 1,
    bottom: 1,
    backgroundColor: PAGES,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#C9B99C',
  },
  topShade: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(40,20,8,0.12)' },
  band: { position: 'absolute', left: 2, right: 2, height: 2, opacity: 0.9 },
  line: { position: 'absolute', left: 2, right: 2, height: 1, opacity: 0.75 },
  ridge: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: 'rgba(0,0,0,0.18)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,240,220,0.28)',
  },
  crescent: { position: 'absolute', bottom: 15, left: 0, right: 0, alignItems: 'center', opacity: 0.9 },
  label: {
    position: 'absolute',
    left: 3,
    right: 3,
    backgroundColor: LABEL_PAPER,
    borderRadius: 1.5,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: woodTones.brassDark,
  },
  titleBox: { position: 'absolute', justifyContent: 'center', transform: [{ rotate: '-90deg' }] },
  // lineHeight bilerek verilmedi: serif yazi tipinde dar satir yuksekligi Turkce harflerin ustunu keser.
  title: { fontFamily: fonts.serifBold, textAlign: 'center' },
  author: { fontFamily: fonts.bold, textAlign: 'center', opacity: 0.8, marginTop: -1 },
  favorite: { position: 'absolute', top: 1, left: 0, right: 0, alignItems: 'center' },
  ribbon: {
    position: 'absolute',
    top: -10,
    right: 5,
    width: 5,
    height: 18,
    borderTopLeftRadius: 1,
    borderTopRightRadius: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(30,10,4,0.45)',
  },
});
