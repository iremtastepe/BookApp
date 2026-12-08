import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { colors } from '../theme/colors';

type Props = {
  percent: number;
  size?: number;
  thickness?: number;
  color?: string;
  trackColor?: string; // bos halkanin rengi (koyu zeminde acik ton verilir)
  children?: ReactNode;
};

// SVG olmadan dairesel ilerleme. Iki yarim pencerenin her birinde, karsi yarisi boyali bir halka dondurulur:
// sag pencere 0-%50'yi, sol pencere %50-100'u doldurur. Ortaya children (ör. yuzde) yazilir.
export function ProgressRing({ percent, size = 84, thickness = 8, color = colors.secondary, trackColor = colors.border, children }: Props) {
  const p = Math.max(0, Math.min(100, percent));
  const half = size / 2;
  const ring = {
    position: 'absolute' as const,
    top: 0,
    width: size,
    height: size,
    borderRadius: half,
    borderWidth: thickness,
    borderColor: color,
  };
  const clip = { position: 'absolute' as const, top: 0, width: half, height: size, overflow: 'hidden' as const };
  const rotator = (angle: number, left: number) => ({
    position: 'absolute' as const,
    top: 0,
    left,
    width: size,
    height: size,
    transform: [{ rotate: `${angle}deg` }],
  });

  return (
    <View
      style={{ width: size, height: size }}
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: 100, now: Math.round(p) }}>
      <View style={[ring, { left: 0, borderColor: trackColor }]} />

      {p > 0 ? (
        <View style={[clip, { left: half }]}>
          <View style={rotator(Math.min(p, 50) * 3.6, -half)}>
            <View style={[clip, { left: 0 }]}>
              <View style={[ring, { left: 0 }]} />
            </View>
          </View>
        </View>
      ) : null}

      {p > 50 ? (
        <View style={[clip, { left: 0 }]}>
          <View style={rotator((p - 50) * 3.6, 0)}>
            <View style={[clip, { left: half }]}>
              <View style={[ring, { left: -half }]} />
            </View>
          </View>
        </View>
      ) : null}

      <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
