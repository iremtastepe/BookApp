// Tek bir kitaplik kaydinin yonetimi: yukleme, tek tek kaydetme ve sonucun alana gore gosterilmesi.
//
// - Ekran her odaga geldiginde kayit sunucudan yeniden okunur.
// - Her kaydetme sunucudan donen kaydi ekrana yazar. Ayni anda tek kaydetme yapilir.
// - 409 (kayit bu arada degismis veya arsivlenmis) alinirsa kayit yeniden okunur.

import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

import { ApiError } from '../api/ApiError';
import { getBook } from '../api/books';
import { getLibraryItem } from '../api/libraryItem';
import { BookResponse, UserBookDto } from '../api/types';

export type FieldKey = 'status' | 'pageCount' | 'currentPage' | 'started' | 'finished' | 'favorite' | 'rating' | 'review' | 'cover' | 'genre' | 'archive';

export type FieldNotice = { field: FieldKey; ok: boolean; text: string };

const messageOf = (e: unknown) => (e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');

export function useLibraryItem(id: number) {
  const [record, setRecord] = useState<UserBookDto | null>(null);
  const [book, setBook] = useState<BookResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<FieldKey | null>(null);
  const [notice, setNotice] = useState<FieldNotice | null>(null);

  // Eski bir okuma, daha yeni bir okumanin veya kaydetmenin sonucunu ezmesin.
  const latestRead = useRef(0);
  const busy = useRef(false);

  const reload = useCallback(async () => {
    const requestId = ++latestRead.current;
    setError(null);
    try {
      if (!Number.isInteger(id) || id <= 0) throw new ApiError(400, 'Geçersiz kitap bilgisi.');
      const next = await getLibraryItem(id);
      if (requestId !== latestRead.current) return;
      setRecord(next);

      // Katalog bilgileri (ISBN, aciklama, tur) yardimcidir; alinamazsa yonetim yine calisir.
      const details = await getBook(next.bookId).catch(() => null);
      if (requestId === latestRead.current && details !== null) setBook(details);
    } catch (e) {
      if (requestId === latestRead.current) setError(messageOf(e));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  // Basariliysa true doner; ekran o alanin taslagini birakir.
  async function save(
    field: FieldKey,
    action: () => Promise<UserBookDto>,
    successText: (updated: UserBookDto) => string = () => 'Kaydedildi.',
  ): Promise<boolean> {
    if (busy.current) return false;
    busy.current = true;
    setSaving(field);
    setNotice(null);
    try {
      const updated = await action();
      latestRead.current++;
      setRecord(updated);
      setError(null);
      setNotice({ field, ok: true, text: successText(updated) });
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) await reload();
      setNotice({ field, ok: false, text: messageOf(e) });
      return false;
    } finally {
      busy.current = false;
      setSaving(null);
    }
  }

  const fail = (field: FieldKey, text: string) => setNotice({ field, ok: false, text });

  return { record, book, error, saving, notice, reload, save, fail };
}

export type LibraryItemState = ReturnType<typeof useLibraryItem>;
