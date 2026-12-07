import { Text, View } from 'react-native';
import { colors, fonts } from '../theme/colors';

export function ComingSoon({ title }: { title: string }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <Text style={{ fontFamily: fonts.serif, fontSize: 31, color: colors.primary }}>{title}</Text>
      <Text style={{ marginTop: 8, color: colors.muted }}>Bu sayfa yakında.</Text>
    </View>
  );
}