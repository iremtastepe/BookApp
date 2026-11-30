import { Image, StyleSheet, Text, View } from 'react-native';
import { colors, fonts } from '../theme/colors';

export function BrandHeader() {
  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/images/icon-lunera.png')}
        style={styles.logo}
        resizeMode="contain"
      />
      <Text style={styles.brand}>Lunera</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center', marginBottom: 32 },
  logo: { width: 180, height: 110, marginBottom: 4 },
  brand: { fontFamily: fonts.serif, fontSize: 52, color: colors.primary },
});