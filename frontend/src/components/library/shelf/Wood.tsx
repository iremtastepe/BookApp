// Kitaplik ahsabi. Butun raflar TEK bir dolabin icindedir: kornis, iki yan dikme, dikey tahtalardan arka pano
// ve kaide. Her raf bolmesi (Bay) derinlik hissi verir: ustteki raftan dusen golge, ic yan duvarlarin golgesi ve
// kitaplarin durdugu raf yuzeyi. Raf tahtasinin on kenari (Board) damarli ahsaptir ve rafin adini tasir.
// Dokular assets/images/wood altindaki ozgun, dikissiz tekrarlanan gorsellerdir.

import { Asset } from 'expo-asset';
import { LinearGradient } from 'expo-linear-gradient';
import { SymbolView } from 'expo-symbols';
import { createContext, ReactNode, useContext, useState } from 'react';
import { Image, ImageSourcePropType, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';

import { fonts } from '../../../theme/colors';
import { woodTones } from '../../../theme/tokens';
import { defaultWoodTheme, WoodTheme } from '../../../theme/woodThemes';

// Secilen kitaplik rengi; dolabin butun parcalari buradan okur.
const ThemeContext = createContext<WoodTheme>(defaultWoodTheme);
export const useWoodTheme = () => useContext(ThemeContext);

export const FRAME_WIDTH = 14; // yan dikme
export const CASE_MARGIN = 8; // dolabin ekran kenarina uzakligi
export const BOARD_TOP = 10; // raf yuzeyinin gorunen derinligi
export const BOARD_FRONT = 18; // raf tahtasinin on kenari
// Kitaplarin dibi raf yuzeyinin on kenarindan bu kadar geride durur.
const FOOT = 3;

// Golge rengi; acik renkli kitapliklarda daha hafif.
const shadowOf = (theme: WoodTheme) => (alpha: number) => `rgba(28,10,2,${(alpha * theme.shade).toFixed(3)})`;

// Doku gorselinin olcusu. Image.resolveAssetSource web'de yok. Telefonda require() bir sayi dondurur, olcuyu
// expo-asset verir; web'de require() zaten { uri, width, height } nesnesidir.
function tileSize(source: ImageSourcePropType): { width: number | null; height: number | null } | null {
  if (typeof source === 'number') return Asset.fromModule(source);
  if (source !== null && typeof source === 'object' && 'width' in source) {
    return { width: source.width ?? null, height: source.height ?? null };
  }
  return null;
}

// Dokulu yuzey: ahsap gorseli arkada, icerik onde. Gorsel `resizeMode="repeat"` ile tekrarlanmaz (iOS'ta tek
// karo cizip birakiyor); yuzeyin olcusu alinip karolar elle dosenir. Dokular dikissiz oldugu icin ek yeri
// gorunmez; ayni gorsel bellekte bir kez tutulur.
function Textured({ source, style, children }: { source: ImageSourcePropType; style: StyleProp<ViewStyle>; children?: ReactNode }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const tile = tileSize(source);
  const tileWidth = tile?.width ?? 0;
  const tileHeight = tile?.height ?? 0;
  const cols = tileWidth > 0 ? Math.ceil(size.width / tileWidth) : 0;
  const rows = tileHeight > 0 ? Math.ceil(size.height / tileHeight) : 0;

  const tiles: ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      tiles.push(
        <Image
          key={`${row}-${col}`}
          source={source}
          fadeDuration={0}
          style={{ position: 'absolute', left: col * tileWidth, top: row * tileHeight, width: tileWidth, height: tileHeight }}
        />,
      );
    }
  }

  return (
    <View
      style={style}
      onLayout={(event) => {
        const width = Math.ceil(event.nativeEvent.layout.width);
        const height = Math.ceil(event.nativeEvent.layout.height);
        setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
      }}>
      <View pointerEvents="none" style={styles.tiles}>
        {tiles}
      </View>
      {children}
    </View>
  );
}

// Dolap: kornis, dikmeler, arka pano ve kaide.
export function Bookcase({ theme, children }: { theme: WoodTheme; children: ReactNode }) {
  const shadow = shadowOf(theme);
  return (
    <ThemeContext.Provider value={theme}>
    <View style={[styles.case, { backgroundColor: theme.frame }]}>
      <Textured source={theme.grainH} style={styles.crown}>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,226,190,0.28)', 'rgba(255,226,190,0)', shadow(0.35)]}
          locations={[0, 0.45, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.crownMolding} />
      </Textured>

      <View style={styles.body}>
        <Post side="left" />
        <View style={styles.inner}>
          <Textured source={theme.back} style={StyleSheet.absoluteFill} />
          {children}
        </View>
        <Post side="right" />
      </View>

      <Textured source={theme.grainH} style={styles.base}>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,226,190,0.22)', 'rgba(255,226,190,0)', shadow(0.45)]}
          locations={[0, 0.3, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.toeKick} />
      </Textured>
    </View>
    </ThemeContext.Provider>
  );
}

function Post({ side }: { side: 'left' | 'right' }) {
  const theme = useWoodTheme();
  const shadow = shadowOf(theme);
  const left = side === 'left';
  return (
    <Textured source={theme.grainV} style={styles.post}>
      {/* Dis kenar isik alir, ice bakan kenar golgede kalir. */}
      <LinearGradient
        pointerEvents="none"
        colors={left ? ['rgba(255,226,190,0.3)', 'rgba(255,226,190,0)', shadow(0.4)] : [shadow(0.4), 'rgba(255,226,190,0)', shadow(0.25)]}
        locations={[0, 0.4, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </Textured>
  );
}

// Raf bolmesi: `height` kitaplarin durdugu yukseklik. Icerik bolmenin tamamini kaplar ve alta yaslanir; altta
// raf yuzeyi gorunur.
export function Bay({ height, children }: { height: number; children: ReactNode }) {
  const theme = useWoodTheme();
  const shadow = shadowOf(theme);
  return (
    <View style={{ height: height + BOARD_TOP }}>
      {/* Raf yuzeyi: arkasi golgede, on kenari isikta. */}
      <Textured source={theme.grainH} style={styles.surface}>
        <LinearGradient
          pointerEvents="none"
          colors={[shadow(0.7), shadow(0.25), 'rgba(255,230,200,0.12)']}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
      </Textured>

      {/* Ustteki raftan dusen golge ve ic yan duvarlar. */}
      <LinearGradient pointerEvents="none" colors={[shadow(0.62), shadow(0.18), shadow(0)]} locations={[0, 0.35, 1]} style={styles.topShade} />
      <LinearGradient
        pointerEvents="none"
        colors={[shadow(0.5), shadow(0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.wall, { left: 0 }]}
      />
      <LinearGradient
        pointerEvents="none"
        colors={[shadow(0), shadow(0.55)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={[styles.wall, { right: 0 }]}
      />

      <View style={styles.content}>{children}</View>
    </View>
  );
}

type BoardProps = {
  label?: string;
  count?: number;
  onPressLabel?: () => void;
};

// Raf tahtasinin on kenari. Ortasindaki piring etiket rafin adini ve kitap sayisini gosterir; dokununca rafin
// tamami acilir.
export function Board({ label, count, onPressLabel }: BoardProps) {
  const theme = useWoodTheme();
  const shadow = shadowOf(theme);
  return (
    <Textured source={theme.grainH} style={styles.board}>
      <LinearGradient
        pointerEvents="none"
        colors={['rgba(255,232,200,0.32)', 'rgba(255,232,200,0.04)', shadow(0.3)]}
        locations={[0, 0.25, 1]}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.boardEdge} />
      {label !== undefined ? <Plaque label={label} count={count} onPress={onPressLabel} /> : null}
    </Textured>
  );
}

function Plaque({ label, count, onPress }: { label: string; count?: number; onPress?: () => void }) {
  const text = count !== undefined ? `${label} · ${count}` : label;
  const content = (
    <View style={styles.plaque}>
      <View style={[styles.rivet, { left: 3 }]} />
      <Text style={styles.plaqueText} numberOfLines={1}>
        {text}
      </Text>
      {onPress ? (
        <SymbolView name={{ ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' }} size={8} tintColor="#4A3420" />
      ) : null}
      <View style={[styles.rivet, { right: 3 }]} />
    </View>
  );
  if (!onPress) return content;
  return (
    <Pressable
      onPress={onPress}
      hitSlop={12}
      accessibilityRole="button"
      accessibilityLabel={`${text}, rafın tamamını aç`}
      style={({ pressed }) => pressed && { opacity: 0.75 }}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tiles: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, overflow: 'hidden' },
  case: {
    marginHorizontal: CASE_MARGIN,
    borderRadius: 4,
    shadowColor: '#2A1408',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  crown: { height: 20, overflow: 'hidden', borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  crownMolding: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: 'rgba(28,10,2,0.35)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,226,190,0.25)',
  },
  body: { flexDirection: 'row' },
  post: { width: FRAME_WIDTH, overflow: 'hidden' },
  inner: { flex: 1, overflow: 'hidden' },
  base: { height: 24, overflow: 'hidden', borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  toeKick: { position: 'absolute', left: 6, right: 6, bottom: 0, height: 6, backgroundColor: 'rgba(28,10,2,0.45)' },
  surface: { position: 'absolute', left: 0, right: 0, bottom: 0, height: BOARD_TOP, overflow: 'hidden' },
  topShade: { position: 'absolute', left: 0, right: 0, top: 0, height: 40 },
  wall: { position: 'absolute', top: 0, bottom: 0, width: 14 },
  content: { position: 'absolute', left: 0, right: 0, top: 0, bottom: FOOT },
  board: { height: BOARD_FRONT, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  boardEdge: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1, backgroundColor: 'rgba(28,10,2,0.55)' },
  plaque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    borderRadius: 2,
    backgroundColor: woodTones.brassLight,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: woodTones.brassDark,
  },
  rivet: { position: 'absolute', top: '45%', width: 2.5, height: 2.5, borderRadius: 2, backgroundColor: woodTones.brassDark },
  // lineHeight bilerek verilmedi: dar satir yuksekligi Turkce harflerin ustunu keser.
  plaqueText: { fontFamily: fonts.serifBold, fontSize: 11, color: '#3B2714' },
});
