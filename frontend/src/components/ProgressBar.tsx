import { View } from 'react-native';
import { colors } from '../theme/colors';

export function ProgressBar({ percent, color = colors.primary }: { percent: number; color?: string }) {
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: colors.border, overflow: 'hidden' }}>
      <View style={{ width: `${percent}%`, height: '100%', backgroundColor: color }} />
    </View>
  );
}