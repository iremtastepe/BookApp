// Istatistikler ekranindaki kucuk cizimler: basliktaki sarmasik, ay ozetindeki defne dallari ve yillik ozetteki
// acik kitap. Uygulamanin kendi renkleriyle cizilmis vektorlerdir; resim dosyasi yok. Dekoratiftir: ekran
// okuyuculardan gizlenir.

import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { palette, woodTones } from '../../theme/tokens';

const hidden = { accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' as const };

const sparkle = (x: number, y: number, r: number) =>
  `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`;

// Yaprak: (x, y) sapin dibi, a derece yonu, s boyu.
function leaf(x: number, y: number, a: number, s: number) {
  const r = (a * Math.PI) / 180;
  const tx = x + Math.cos(r) * s;
  const ty = y + Math.sin(r) * s;
  const n = (s * 0.38);
  const px = -Math.sin(r) * n;
  const py = Math.cos(r) * n;
  const mx = (x + tx) / 2;
  const my = (y + ty) / 2;
  return `M${x} ${y} Q${mx + px} ${my + py} ${tx} ${ty} Q${mx - px} ${my - py} ${x} ${y} Z`;
}

// Ustten sarkan sarmasik dali (baslik sag ustu).
export function Vine({ width = 110 }: { width?: number }) {
  const height = (width * 90) / 110;
  const leaves: [number, number, number, number][] = [
    [96, 6, 150, 16],
    [84, 18, 40, 15],
    [74, 30, 160, 15],
    [64, 44, 30, 14],
    [54, 56, 150, 13],
    [46, 70, 40, 12],
    [104, 20, 70, 13],
  ];
  return (
    <View {...hidden}>
      <Svg width={width} height={height} viewBox="0 0 110 90">
        <Path d="M110 0 C 96 10, 80 24, 70 38 S 50 66, 40 86" stroke={palette.wine} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        <Path d="M104 0 C 104 10, 104 18, 106 26" stroke={palette.wine} strokeWidth={1.2} fill="none" strokeLinecap="round" />
        {leaves.map(([x, y, a, s], i) => (
          <Path key={i} d={leaf(x, y, a, s)} fill={i % 2 === 0 ? palette.bordeaux : palette.rose} opacity={0.9} />
        ))}
      </Svg>
    </View>
  );
}

// Iki yanda yukari kivrilan defne dallari ("2 kitap bitirdin" kutusu).
export function Laurel({ width = 96 }: { width?: number }) {
  const height = (width * 44) / 96;
  const side = (flip: boolean) => {
    const sx = flip ? -1 : 1;
    const tx = flip ? 96 : 0;
    const pts: [number, number, number][] = [
      [14, 40, -100],
      [10, 30, -120],
      [8, 20, -110],
      [8, 10, -95],
    ];
    return (
      <G transform={`translate(${tx} 0) scale(${sx} 1)`}>
        <Path d="M22 42 C 10 36, 4 22, 10 4" stroke={palette.rose} strokeWidth={1.4} fill="none" strokeLinecap="round" />
        {pts.map(([x, y, a], i) => (
          <G key={i}>
            <Path d={leaf(x, y, a + 60, 9)} fill={palette.rose} opacity={0.85} />
            <Path d={leaf(x, y, a - 50, 8)} fill={palette.rose} opacity={0.6} />
          </G>
        ))}
      </G>
    );
  };
  return (
    <View {...hidden}>
      <Svg width={width} height={height} viewBox="0 0 96 44">
        {side(false)}
        {side(true)}
      </Svg>
    </View>
  );
}

// Acik kitap ve etrafinda piring yildizlar (Yillik Okuma Ozeti karti).
export function OpenBook({ width = 110 }: { width?: number }) {
  const height = (width * 80) / 110;
  return (
    <View {...hidden}>
      <Svg width={width} height={height} viewBox="0 0 110 80">
        <G fill={woodTones.brass}>
          <Path d={sparkle(30, 12, 6)} />
          <Path d={sparkle(92, 8, 4)} />
          <Path d={sparkle(14, 40, 3)} />
          <Path d={sparkle(76, 18, 2.5)} />
        </G>
        {/* kapak */}
        <Path d="M14 46 L56 62 L100 42 L100 52 L56 74 L12 56 Z" fill={palette.bordeaux} />
        {/* sayfalar */}
        <Path d="M18 30 Q38 26 56 38 L56 64 Q38 52 18 54 Z" fill={palette.paper} stroke={palette.linen} strokeWidth={1} />
        <Path d="M56 38 Q74 22 96 26 L96 48 Q74 46 56 64 Z" fill={palette.paper} stroke={palette.linen} strokeWidth={1} />
        <Path d="M22 36 Q38 32 52 42 M22 42 Q38 38 52 48 M60 42 Q74 30 92 32 M60 48 Q74 38 92 38" stroke={palette.linen} strokeWidth={0.9} fill="none" />
        <Path d="M56 38 L56 64" stroke={palette.rose} strokeWidth={1} />
      </Svg>
    </View>
  );
}
