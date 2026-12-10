// Hedeflerim kartlarindaki kucuk cizimler: ust uste kitaplar, yaninda bir dal veya fincan.
// Uygulamanin kendi renkleriyle (mor/bordo, gul, piring, parsomen) elle cizilmis vektorlerdir; resim dosyasi yok.
// Dekoratiftir: ekran okuyuculardan gizlenir.

import { View } from 'react-native';
import Svg, { Ellipse, G, Path, Rect } from 'react-native-svg';

import { palette, woodTones } from '../../theme/tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

// Lunera amblemindeki dort koseli yildiz.
const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`;

// Tek kitap (sirti bize donuk): renkli cilt, sagda sayfa kenari, sirtta iki piring serit ve ince bir parlaklik.
function Book({ x, y, w, h, cover, dark }: { x: number; y: number; w: number; h: number; cover: string; dark: string }) {
  return (
    <G>
      <Rect x={x} y={y} width={w} height={h} rx={3} fill={cover} />
      {/* sayfa kenari */}
      <Rect x={x + w - 7} y={y + 2.5} width={6} height={h - 5} rx={1} fill={palette.paper} />
      <Path d={`M${x + w - 6} ${y + h * 0.4} H${x + w - 2} M${x + w - 6} ${y + h * 0.62} H${x + w - 2}`} stroke={palette.linen} strokeWidth={0.8} />
      {/* alt golge ve ust parlaklik */}
      <Rect x={x} y={y + h - 3} width={w - 7} height={3} rx={1.5} fill={dark} opacity={0.55} />
      <Path d={`M${x + 4} ${y + 2.2} H${x + w - 12}`} stroke="#FFFFFF" strokeOpacity={0.18} strokeWidth={1.4} strokeLinecap="round" />
      {/* piring seritler */}
      <Path d={`M${x + 9} ${y + 3} V${y + h - 3} M${x + 13} ${y + 3} V${y + h - 3}`} stroke={woodTones.brass} strokeWidth={1.3} />
      <Path d={`M${x + w - 18} ${y + 3} V${y + h - 3}`} stroke={woodTones.brass} strokeWidth={1.3} />
      <Rect x={x + (w - 7) / 2 - 9} y={y + h / 2 - 2.5} width={18} height={5} rx={1.5} fill={woodTones.brass} opacity={0.75} />
    </G>
  );
}

// Uc kitaplik yigin. variant: 'sparkle' (aylik hedef), 'plant' (yillik hedef), 'cup' (ay ozeti).
export function BookStack({ width = 110, variant = 'sparkle' }: { width?: number; variant?: 'sparkle' | 'plant' | 'cup' }) {
  const height = (width * 90) / 120;
  return (
    <View {...hidden}>
    <Svg width={width} height={height} viewBox="0 -4 120 94">
      {/* golge */}
      <Ellipse cx={58} cy={84} rx={46} ry={4} fill={palette.linen} opacity={0.8} />

      {variant === 'plant' ? (
        <G>
          <Path d="M84 30 C 86 20, 90 12, 98 2" stroke={palette.wine} strokeWidth={2.4} fill="none" strokeLinecap="round" />
          <Path d="M86 22 C 74 20, 68 10, 70 0 C 80 4, 86 12, 86 22 Z" fill={palette.bordeaux} />
          <Path d="M90 14 C 100 14, 108 6, 110 -2 C 100 0, 92 6, 90 14 Z" fill={palette.wine} />
          <Path d="M85 28 C 96 30, 106 24, 112 16 C 102 14, 90 20, 85 28 Z" fill={palette.bordeaux} />
          <Path d="M84 29 C 74 30, 64 26, 60 18 C 70 16, 80 20, 84 29 Z" fill={palette.wine} />
        </G>
      ) : null}

      <Book x={8} y={60} w={96} h={22} cover={palette.bordeaux} dark={palette.wine} />
      <Book x={18} y={44} w={80} h={17} cover={palette.rose} dark={palette.bordeaux} />
      <Book x={12} y={29} w={72} h={16} cover={palette.wine} dark={palette.bordeaux} />

      {variant === 'sparkle' ? (
        <G fill={woodTones.brass}>
          <Path d={sparkle(98, 14, 7)} />
          <Path d={sparkle(84, 6, 4)} />
          <Path d={sparkle(110, 30, 4)} />
        </G>
      ) : null}

      {variant === 'cup' ? (
        <G>
          {/* fincan ve buhar */}
          <Path d="M90 6 C 86 10, 94 12, 90 18 M98 4 C 94 8, 102 10, 98 16" stroke={palette.linen} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          <Path d="M82 22 H106 L104 38 Q103 42 99 42 H89 Q85 42 84 38 Z" fill={palette.paper} stroke={palette.rose} strokeWidth={1.5} />
          <Path d="M106 26 Q114 26 112 32 Q110 37 104 36" stroke={palette.rose} strokeWidth={1.8} fill="none" />
        </G>
      ) : null}
    </Svg>
    </View>
  );
}
