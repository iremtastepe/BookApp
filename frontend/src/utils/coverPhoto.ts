// Kapak fotografi cekme / galeriden secme ve 2:3 kirpma. Kitap yonetim ekranindaki kapak (CoverEditor) ve
// elle kitap ekleme ekrani ayni akisi kullanir: fotograf secilir -> kirpma ekrani (cover-crop) acilir ->
// kullanici kapagi cerceveye yerlestirir -> kirpilmis, kucultulmus JPEG doner.
//
// Fotograflar ekranlar arasinda adres parametresiyle DEGIL bu modulde bellekte tasinir: cihazdaki dosya
// yollari "%2540" gibi kodlanmis karakterler icerir ve adres parametresi olarak cozulunce yol bozulur.

import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';

export type CoverPhoto = { uri: string; mimeType?: string | null; fileName?: string | null };

// Kirpma ekranina giden fotograf (piksel boyutlariyla).
export type CropSource = { uri: string; width: number; height: number };

// Secilen fotograf, kullaniciya gosterilecek hata veya vazgecildiyse null.
export type PickResult = { photo: CoverPhoto } | { error: string } | null;

// Kirpma yapilmaz (allowsEditing yok): iOS'un kendi kirpmasi yalnizca kare keser; kapak 2:3 kirpilir.
const PICKER_OPTIONS: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };

export async function pickCoverPhoto(source: 'camera' | 'library'): Promise<PickResult> {
  const permission =
    source === 'camera'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    return {
      error:
        source === 'camera'
          ? 'Kamera izni verilmedi. Telefon ayarlarından izin verebilirsin.'
          : 'Fotoğraflarına erişim izni verilmedi. Telefon ayarlarından izin verebilirsin.',
    };
  }

  const result =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(PICKER_OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(PICKER_OPTIONS);
  if (result.canceled || result.assets.length === 0) return null;

  const asset = result.assets[0];
  if (!asset.width || !asset.height) return { error: 'Fotoğraf okunamadı. Başka bir fotoğraf dene.' };

  const cropped = await cropCoverPhoto({ uri: asset.uri, width: asset.width, height: asset.height });
  return cropped === null ? null : { photo: cropped };
}

// ---- Kirpma ekraniyla haberlesme ----

type PendingCrop = { source: CropSource; resolve: (photo: CoverPhoto | null) => void };
let pendingCrop: PendingCrop | null = null;

function cropCoverPhoto(source: CropSource): Promise<CoverPhoto | null> {
  pendingCrop?.resolve(null); // yarim kalmis eski kirpma (olmamali) vazgecilmis sayilir
  return new Promise((resolve) => {
    pendingCrop = { source, resolve };
    router.push('/cover-crop');
  });
}

// Kirpma ekrani acilinca kirpilacak fotografi alir (yoksa null: ekran kendini kapatir).
export const cropRequest = (): CropSource | null => pendingCrop?.source ?? null;

// Kirpma ekrani sonucu bildirir (vazgecildiyse null). Ayni istek icin yalnizca ilk cagri sayilir.
export function finishCrop(photo: CoverPhoto | null) {
  const pending = pendingCrop;
  pendingCrop = null;
  pending?.resolve(photo);
}

// ---- Elle eklenen kitabin kapagi ----
// Elle ekleme ekraninda secilen fotograf, kitap kitapliga eklenince (book-details) yuklenir.

const addCovers = new Map<number, CoverPhoto>();

export const setAddCover = (bookId: number, photo: CoverPhoto) => addCovers.set(bookId, photo);
export const getAddCover = (bookId: number): CoverPhoto | null => addCovers.get(bookId) ?? null;
export const clearAddCover = (bookId: number) => addCovers.delete(bookId);
