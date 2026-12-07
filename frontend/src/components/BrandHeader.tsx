import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts } from '../theme/colors';
import { LuneraMark } from './brand/LuneraMark';

export function BrandHeader() {
  return (
    <View style={styles.container}>
      <LuneraMark width={184} />
      <Text style={styles.brand}>Lunera</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', marginBottom: 32, gap: 4 },
  brand: { fontFamily: fonts.serif, fontSize: 58, color: colors.primary },
});
