import { memo, ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Ellipse, Path, Rect } from 'react-native-svg';

import { woodTones } from '../../../theme/tokens';
import { DecorKind, decorWidth } from '../../../utils/bookshelf';

// Raf susleri. Yalnizca kitaplarin bittigi yerdeki bos alanda dururlar; dokunulamaz ve ekran okuyucuda
// gizlidir. Duz renklerle cizilir (renk gecisi kullanilmaz): her platformda ayni gorunur.
const hidden = { accessible: false, importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none' } as const;

const BRASS = woodTones.brass;
const BRASS_LIGHT = woodTones.brassLight;
const BRASS_DARK = woodTones.brassDark;

function Art({ width, height, scale, children }: { width: number; height: number; scale: number; children: ReactNode }) {
  return (
    <Svg width={width * scale} height={height * scale} viewBox={`0 0 ${width} ${height}`}>
      {children}
    </Svg>
  );
}

// Piring kitap tutucu: kitaplarin yaslandigi ince levha ve tabani.
export const Bookend = memo(function Bookend({ scale }: { scale: number }) {
  return (
    <View {...hidden} style={{ justifyContent: 'flex-end', marginLeft: 2 }}>
      <Art width={14} height={84} scale={scale}>
        <Rect x={3} y={2} width={8} height={80} rx={2} fill={BRASS} />
        <Rect x={4} y={4} width={2} height={76} rx={1} fill={BRASS_LIGHT} opacity={0.8} />
        <Path d="M7 14 A4 4 0 1 0 7 22 A3 3 0 1 1 7 14 Z" fill={BRASS_DARK} />
        <Rect x={0} y={80} width={14} height={4} rx={1} fill={BRASS_DARK} />
      </Art>
    </View>
  );
});

function Plant({ scale }: { scale: number }) {
  return (
    <Art width={52} height={82} scale={scale}>
      <Path d="M26 50 C 16 40, 6 36, 2 22 C 14 25, 22 34, 26 48 Z" fill="#6F8A5B" />
      <Path d="M26 50 C 34 36, 44 30, 50 16 C 38 20, 30 30, 26 48 Z" fill="#5B7A4A" />
      <Path d="M26 50 C 22 34, 24 16, 29 4 C 33 18, 31 34, 27 50 Z" fill="#7E9B66" />
      <Path d="M26 52 C 18 46, 11 46, 6 41 C 14 39, 21 44, 26 50 Z" fill="#4F6B40" />
      <Path d="M12 52 L40 52 L36 80 L16 80 Z" fill="#B4664A" />
      <Rect x={10} y={50} width={32} height={6} rx={2} fill="#C97A5B" />
      <Rect x={16} y={56} width={3} height={22} fill="#C97A5B" opacity={0.5} />
    </Art>
  );
}

function Fern({ scale }: { scale: number }) {
  return (
    <Art width={46} height={70} scale={scale}>
      <Path d="M23 44 C 14 34, 5 31, 1 20 C 11 22, 18 31, 23 42 Z" fill="#7C8F63" />
      <Path d="M23 44 C 32 34, 41 31, 45 20 C 35 22, 28 31, 23 42 Z" fill="#6C8257" />
      <Path d="M23 44 C 21 32, 21 20, 23 8 C 25 20, 25 32, 23 44 Z" fill="#8EA272" />
      <Ellipse cx={23} cy={57} rx={15} ry={12} fill="#EDE3D3" />
      <Ellipse cx={23} cy={47} rx={15} ry={3.5} fill="#D9CCB7" />
      <Path d="M11 60 Q23 66 35 60" stroke="#C9B99F" strokeWidth={1.2} fill="none" />
    </Art>
  );
}

function Vase({ scale }: { scale: number }) {
  return (
    <Art width={34} height={86} scale={scale}>
      <Path d="M17 30 C 15 20, 10 12, 6 2" stroke="#7A6A55" strokeWidth={1.2} fill="none" />
      <Path d="M17 30 C 19 18, 24 10, 30 4" stroke="#7A6A55" strokeWidth={1.2} fill="none" />
      <Ellipse cx={6} cy={4} rx={3.5} ry={2.5} fill="#D9B4A8" />
      <Ellipse cx={30} cy={5} rx={3} ry={2.2} fill="#E3C7B9" />
      <Ellipse cx={13} cy={12} rx={2.5} ry={2} fill="#D9B4A8" />
      <Path d="M12 32 L22 32 L23 40 C 31 46, 31 76, 26 84 L8 84 C 3 76, 3 46, 11 40 Z" fill="#2F4A5A" />
      <Rect x={11} y={30} width={12} height={4} rx={1.5} fill="#3D5D70" />
      <Path d="M9 50 C 8 60, 8 70, 10 78" stroke="#4E7186" strokeWidth={2} fill="none" />
    </Art>
  );
}

function Candle({ scale }: { scale: number }) {
  return (
    <Art width={30} height={74} scale={scale}>
      <Path d="M15 6 C 18 11, 18 15, 15 17 C 12 15, 12 11, 15 6 Z" fill="#F2C26B" />
      <Rect x={14.4} y={16} width={1.2} height={4} fill="#3B2A20" />
      <Rect x={10} y={20} width={10} height={34} rx={2} fill="#F4EBDD" />
      <Rect x={10} y={20} width={3} height={34} fill="#FFFFFF" opacity={0.5} />
      <Rect x={7} y={54} width={16} height={4} rx={1} fill={BRASS} />
      <Rect x={13} y={58} width={4} height={8} fill={BRASS_DARK} />
      <Ellipse cx={15} cy={69} rx={12} ry={4} fill={BRASS} />
      <Ellipse cx={13} cy={68} rx={6} ry={1.5} fill={BRASS_LIGHT} opacity={0.7} />
    </Art>
  );
}

function Moon({ scale }: { scale: number }) {
  return (
    <Art width={40} height={66} scale={scale}>
      <Path d="M25 4 A20 20 0 1 0 25 44 A16 16 0 1 1 25 4 Z" fill={BRASS} />
      <Path d="M13 12 A16 16 0 0 0 12 38" stroke={BRASS_LIGHT} strokeWidth={2} fill="none" opacity={0.8} />
      <Rect x={18} y={44} width={4} height={12} fill={BRASS_DARK} />
      <Rect x={10} y={56} width={20} height={8} rx={2} fill={woodTones.frame} />
      <Rect x={10} y={56} width={20} height={2} rx={1} fill={woodTones.frameLight} />
    </Art>
  );
}

function Hourglass({ scale }: { scale: number }) {
  return (
    <Art width={26} height={56} scale={scale}>
      <Rect x={1} y={0} width={24} height={4} rx={1} fill={woodTones.frame} />
      <Rect x={1} y={52} width={24} height={4} rx={1} fill={woodTones.frame} />
      <Rect x={3} y={4} width={2} height={48} fill={BRASS_DARK} />
      <Rect x={21} y={4} width={2} height={48} fill={BRASS_DARK} />
      <Path d="M7 5 L19 5 C 19 16, 14 22, 13 28 C 12 22, 7 16, 7 5 Z" fill="#EEE6D8" opacity={0.9} />
      <Path d="M7 51 L19 51 C 19 40, 14 34, 13 28 C 12 34, 7 40, 7 51 Z" fill="#EEE6D8" opacity={0.9} />
      <Path d="M9 51 L17 51 C 16 45, 14 43, 13 42 C 12 43, 10 45, 9 51 Z" fill="#C9A96A" />
      <Path d="M10 12 L16 12 C 15 16, 14 18, 13 19 C 12 18, 11 16, 10 12 Z" fill="#C9A96A" />
    </Art>
  );
}

export const ShelfDecor = memo(function ShelfDecor({ kind, scale }: { kind: DecorKind; scale: number }) {
  const art =
    kind === 'plant' ? (
      <Plant scale={scale} />
    ) : kind === 'fern' ? (
      <Fern scale={scale} />
    ) : kind === 'vase' ? (
      <Vase scale={scale} />
    ) : kind === 'candle' ? (
      <Candle scale={scale} />
    ) : kind === 'moon' ? (
      <Moon scale={scale} />
    ) : (
      <Hourglass scale={scale} />
    );
  return (
    <View {...hidden} style={{ width: decorWidth[kind] * scale, alignItems: 'center', justifyContent: 'flex-end' }}>
      {art}
    </View>
  );
});
