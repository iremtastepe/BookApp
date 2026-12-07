import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { API_BASE_URL } from '../config';
import { colors, fonts } from '../theme/colors';

// Bu boyuttan küçük görseller gerçek kapak sayılmaz (bazı kaynaklar kapak yokken 1x1 boş görsel döndürür).
const MIN_COVER_SIZE = 40;

type Props = {
  title: string;
  uri: string | null;
  width: number;
  height: number;
  radius?: number;
  fontSize?: number;
};

// Kitap kapağı. Kapak alanı HER ZAMAN görünür: altta başlık yazılı bordo yer tutucu durur, kapak görseli onun
// üstüne biner. Görsel yüklenirken, yüklenemezse, boş/saydam gelirse veya çok küçükse yer tutucu görünmeye
// devam eder; görsel düzgün yüklenince onu tamamen örter. Arama sonuçlarında ve detay ekranında ortak kullanılır.
export function BookCover({ title, uri, width, height, radius = 8, fontSize = 13 }: Props) {
  // Hangi adresin yuklenemedigi: kapak degisince (orn. fotograf yuklenince) yeni adres yeniden denenir.
  const [failedFor, setFailedFor] = useState<string | null>(null);
  // Kullanicinin yukledigi fotograflar sunucuda tutulur ve "/covers/..." diye goreli adresle gelir.
  const source = uri?.startsWith('/') ? `${API_BASE_URL}${uri}` : uri;
  const failed = source !== null && failedFor === source;

  return (
    <View style={[styles.cover, { width, height, borderRadius: radius }]}>
      <View style={styles.placeholder}>
        <Text style={[styles.placeholderText, { fontSize }]} numberOfLines={7}>
          {title}
        </Text>
      </View>

      {source && !failed ? (
        <Image
          source={{ uri: source }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          onError={() => setFailedFor(source)}
          onLoad={(event) => {
            if (event.source.width < MIN_COVER_SIZE || event.source.height < MIN_COVER_SIZE) setFailedFor(source);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { overflow: 'hidden', backgroundColor: colors.primary },
  placeholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    padding: 8,
  },
  placeholderText: { fontFamily: fonts.serif, color: colors.surface, textAlign: 'center' },
});
