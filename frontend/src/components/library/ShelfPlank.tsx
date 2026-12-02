import { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { wood } from '../../theme/colors';

// Raf ic bosluklari; kitaplari siralara dizerken kullanilabilir genislik bunlardan hesaplanir.
export const PLANK_PADDING = 10;
// Raf yuksekligi icerige gore belirlenir; bu deger yalnizca cok kisa siralar icin alt sinirdir.
const PLANK_MIN_HEIGHT = 76;

// Tek ahsap sira: arka pano, uzerinde duran icerik ve raf tahtasi.
export function ShelfPlank({ children, gap = 2 }: { children: ReactNode; gap?: number }) {
  return (
    <View style={styles.shelf}>
      <View style={[styles.back, { gap }]}>{children}</View>
      <View style={styles.top} />
      <View style={styles.front} />
    </View>
  );
}

const styles = StyleSheet.create({
  shelf: {
    shadowColor: '#5A3A35',
    shadowOpacity: 0.18,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 5 },
  },
  back: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    minHeight: PLANK_MIN_HEIGHT,
    paddingHorizontal: PLANK_PADDING,
    paddingTop: 12,
    backgroundColor: wood.back,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
  },
  top: { height: 5, backgroundColor: wood.top },
  front: { height: 10, backgroundColor: wood.front, borderBottomLeftRadius: 5, borderBottomRightRadius: 5 },
});
