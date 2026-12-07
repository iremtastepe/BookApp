import { SymbolView } from 'expo-symbols';
import { ActivityIndicator, Alert, AlertButton, Pressable, StyleSheet, View } from 'react-native';

import { removeCover, uploadCover } from '../../api/libraryItem';
import { UserBookDto } from '../../api/types';
import { colors } from '../../theme/colors';
import { pickCoverPhoto } from '../../utils/coverPhoto';
import { BookCover } from '../BookCover';
import { SectionProps } from './parts';

type Props = SectionProps & { book: UserBookDto; width: number; height: number };

// Yonetim ekranindaki kapak: dokununca kullanici kapagin fotografini ceker veya galeriden secer.
// Fotograf yalnizca bu kullanicinin kitapliginda gorunur; ortak katalogdaki kapagi degistirmez.
export function CoverEditor({ item, locked, ask, book, width, height }: Props) {
  const uploading = item.saving === 'cover';

  async function pick(source: 'camera' | 'library') {
    const picked = await pickCoverPhoto(source);
    if (picked === null) return;
    if ('error' in picked) {
      item.fail('cover', picked.error);
      return;
    }
    await item.save('cover', () => uploadCover(book.id, picked.photo), () => 'Kapak fotoğrafın kaydedildi.');
  }

  function confirmRemove() {
    ask({
      title: 'Kapak fotoğrafın kaldırılsın mı?',
      lines: ['Çektiğin fotoğraf silinir; kitabın kayıtlı bir kapağı varsa o görünür.'],
      confirmLabel: 'Kaldır',
      onConfirm: () => void item.save('cover', () => removeCover(book.id), () => 'Kapak fotoğrafın kaldırıldı.'),
    });
  }

  function open() {
    const buttons: AlertButton[] = [
      { text: 'Fotoğraf çek', onPress: () => void pick('camera') },
      { text: 'Galeriden seç', onPress: () => void pick('library') },
    ];
    if (book.hasCustomCover) buttons.push({ text: 'Fotoğrafı kaldır', style: 'destructive', onPress: confirmRemove });
    buttons.push({ text: 'Vazgeç', style: 'cancel' });

    Alert.alert(
      'Kapak fotoğrafı',
      book.hasCustomCover
        ? 'Fotoğrafını değiştirebilir veya kaldırabilirsin.'
        : 'Kitabın kapağını çek veya galeriden seç. Fotoğraf yalnızca senin kitaplığında görünür.',
      buttons,
    );
  }

  const disabled = locked || item.saving !== null;

  return (
    <Pressable
      onPress={open}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={book.hasCustomCover ? 'Kapak fotoğrafını değiştir' : 'Kapak fotoğrafı ekle'}
      style={({ pressed }) => pressed && styles.pressed}>
      <BookCover title={book.title} uri={book.coverImageUrl} width={width} height={height} radius={8} fontSize={11} />
      {locked ? null : (
        <View style={styles.badge}>
          {uploading ? (
            <ActivityIndicator size="small" color={colors.surface} />
          ) : (
            <SymbolView name={{ ios: 'camera.fill', android: 'photo_camera', web: 'photo_camera' }} size={14} tintColor={colors.surface} />
          )}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  badge: {
    position: 'absolute',
    right: -6,
    bottom: -6,
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.tint,
  },
});
