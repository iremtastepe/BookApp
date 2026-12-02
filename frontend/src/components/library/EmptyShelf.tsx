import { StyleSheet, Text, View } from 'react-native';

import { colors, fonts, wood } from '../../theme/colors';
import { ShelfPlank } from './ShelfPlank';

// Bos rafta duran soluk kitap siluetleri (yalnizca susleme).
const ghosts = [
  { width: 30, height: 92 },
  { width: 22, height: 110 },
  { width: 36, height: 84 },
];

type Props = { text: string; onAdd: () => void };

export function EmptyShelf({ text, onAdd }: Props) {
  return (
    <ShelfPlank gap={3}>
      <View style={styles.ghosts} accessible={false}>
        {ghosts.map((ghost) => (
          <View key={ghost.height} style={[styles.ghost, ghost]} />
        ))}
      </View>
      <View style={styles.message}>
        <Text style={styles.text}>{text}</Text>
        <Text style={styles.link} onPress={onAdd} accessibilityRole="button">
          Kitap ekle
        </Text>
      </View>
    </ShelfPlank>
  );
}

const styles = StyleSheet.create({
  ghosts: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  ghost: {
    borderWidth: 1.5,
    borderBottomWidth: 0,
    borderStyle: 'dashed',
    borderColor: wood.top,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    opacity: 0.7,
  },
  message: { flex: 1, alignSelf: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  text: { fontFamily: fonts.italic, fontSize: 14, lineHeight: 20, color: colors.text, textAlign: 'center' },
  link: { fontFamily: fonts.bold, fontSize: 14, color: colors.primary, textDecorationLine: 'underline', padding: 4 },
});
