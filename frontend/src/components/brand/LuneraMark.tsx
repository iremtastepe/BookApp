import Svg, { Path } from 'react-native-svg';

import { palette } from '../../theme/tokens';

type Props = { width: number; color?: string; accent?: string };

// Lunera amblemi: acik kitap, ustunde dort koseli yildiz ve onu saran yorunge. Vektor ve saydam oldugu icin
// her zeminde (parsomen, kart, koyu ahsap) kutu gibi durmadan oturur. En-boy orani 200:120.
export function LuneraMark({ width, color = palette.bordeaux, accent = palette.forest }: Props) {
  const height = (width * 120) / 200;
  const sparkle = (x: number, y: number, r: number) =>
    `M${x} ${y - r} L${x + r * 0.28} ${y - r * 0.28} L${x + r} ${y} L${x + r * 0.28} ${y + r * 0.28} L${x} ${y + r} L${x - r * 0.28} ${y + r * 0.28} L${x - r} ${y} L${x - r * 0.28} ${y - r * 0.28} Z`;

  return (
    <Svg width={width} height={height} viewBox="0 0 200 120" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* yorunge */}
      <Path d="M58 86 C 70 52, 118 22, 162 24 C 124 32, 84 56, 64 88 Z" fill={accent} />
      {/* parildayan kucuk yildizlar */}
      <Path d={sparkle(52, 34, 7)} fill={accent} />
      <Path d={sparkle(152, 12, 6)} fill={accent} />
      <Path d={sparkle(40, 62, 5)} fill={accent} />
      <Path d={sparkle(156, 56, 6)} fill={accent} />
      {/* ana yildiz */}
      <Path d={sparkle(100, 46, 32)} fill={color} />
      {/* acik kitap: sayfalar ve cilt */}
      <Path d="M100 95 C 82 80, 54 74, 28 79" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Path d="M100 101 C 80 88, 50 82, 22 87" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Path d="M100 95 C 118 80, 146 74, 172 79" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Path d="M100 101 C 120 88, 150 82, 178 87" stroke={color} strokeWidth={3.2} fill="none" strokeLinecap="round" />
      <Path
        d="M100 110 C 78 97, 44 92, 12 98 L 16 90 C 46 85, 80 90, 100 102 C 120 90, 154 85, 184 90 L 188 98 C 156 92, 122 97, 100 110 Z"
        fill={color}
      />
    </Svg>
  );
}
