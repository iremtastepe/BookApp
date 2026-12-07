// ISBN ile kitap bulma ve ortak kitap detay ekranına (book-details) geçme.
// Kitap Ekle (arama) ve ISBN Tara (barkod) ekranları aynı kuralları kullanır:
//   - boş / geçersiz ISBN için sunucuya gitmeden mesaj gösterilir (istek hakkı harcanmaz)
//   - bulunursa /book-details?bookId=<katalog id> açılır
//   - bulunamazsa / servis hatasında ekrana gösterilecek mesaj döner; ISBN kayıtlarda yoksa notFound true olur
//     (bazı baskılar ISBN ile bulunamıyor ama adıyla aranınca çıkıyor: ekran kullanıcıyı adla aramaya yönlendirir)

import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Keyboard } from 'react-native';

import { ApiError } from '../api/ApiError';
import { searchByIsbn } from '../api/books';
import { cleanIsbn, validateIsbn } from '../utils/isbn';

export function useIsbnLookup() {
  const [searching, setSearching] = useState(false);
  const [error, setErrorText] = useState('');
  const [notFound, setNotFound] = useState(false);

  const setError = useCallback((message: string) => {
    setErrorText(message);
    setNotFound(false);
  }, []);

  // Kitap bulunup detay ekranına geçildiyse true döner.
  const lookup = useCallback(async (value: string): Promise<boolean> => {
    const problem = validateIsbn(value);
    if (problem !== null) {
      setError(problem);
      return false;
    }

    setError('');
    setSearching(true);
    Keyboard.dismiss(); // detay ekranı klavye açıkken açılıp alt paneli örtmesin
    try {
      const book = await searchByIsbn(cleanIsbn(value));
      router.push({ pathname: '/book-details', params: { bookId: String(book.id) } });
      return true;
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Beklenmeyen bir hata oluştu.');
      setNotFound(e instanceof ApiError && e.status === 404);
      return false;
    } finally {
      setSearching(false);
    }
  }, [setError]);

  return { searching, error, notFound, setError, lookup };
}
