import { Text, View } from 'react-native';
import { colors } from '../theme/colors';
import { titleSizes } from '../theme/tokens';

export function ComingSoon({ title }: { title: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <Text style={{ ...titleSizes.screenTitle, color: colors.primary }}>{title}</Text>
      <Text style={{ marginTop: 8, color: colors.muted }}>Bu sayfa yakında.</Text>
    </View>
  );
}