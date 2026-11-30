// ISBN temizleme ve dogrulama. Kurallar backend'deki IsbnHelper ile ayni:
//   - 10 hane: kontrol hanesi dogru olmali (son hane X olabilir)
//   - 13 hane: yalnizca rakam, 978 veya 979 ile baslamali, kontrol hanesi dogru olmali
// Amac: gecersiz ISBN icin sunucuya gitmeden (ve hiz limitini harcamadan) kullaniciya mesaj gostermek.
// Nihai dogrulama yine backend'dedir.

// Tire ve bosluklari siler, kucuk x'i buyuk X yapar.
export function cleanIsbn(input: string): string {
  return input.replace(/[-\s]/g, '').toUpperCase();
}

// Arama kutusuna yazılan metin bir ISBN denemesi mi (10 hane, sonuncusu X olabilir, veya 13 hane)?
// Tire ve boşluklar yok sayılır. "1984" gibi kısa sayılar kitap adı olabileceğinden ISBN sayılmaz.
// true ise arama ISBN yoluyla yapılır (geçersizse kontrol hanesi mesajı gösterilir), değilse başlık/yazar araması.
export function looksLikeIsbn(input: string): boolean {
  const isbn = cleanIsbn(input);
  return /^\d{9}[\dX]$/.test(isbn) || /^\d{13}$/.test(isbn);
}

function isValidIsbn10(isbn: string): boolean {
  let sum = 0;
  for (let i = 0; i < 10; i++) {
    const char = isbn[i];
    let value: number;
    if (i === 9 && char === 'X') value = 10;
    else if (char >= '0' && char <= '9') value = Number(char);
    else return false;
    sum += value * (10 - i);
  }
  return sum % 11 === 0;
}

// EAN-13 / ISBN-13 kontrol hanesi: ilk 12 hane sirayla 1 ve 3 ile carpilir.
function isValidIsbn13Checksum(isbn: string): boolean {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(isbn[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10 === Number(isbn[12]);
}

// Kamerayla okunan EAN-13 barkod degerinden ISBN-13 cikarir; kitap ISBN'i degilse null dondurur.
// Kitabin arkasindaki ISBN barkodu 978/979 ile baslayan 13 haneli EAN-13'tur. Magaza ici barkodlar
// veya yanlis okumalar (978/979 yok, kontrol hanesi hatali) sessizce yok sayilir; boylece
// sunucuya gereksiz istek gitmez ve hiz limiti harcanmaz.
export function parseIsbnBarcode(data: string): string | null {
  const code = data.trim();
  if (!/^\d{13}$/.test(code)) return null;
  if (!code.startsWith('978') && !code.startsWith('979')) return null;
  return isValidIsbn13Checksum(code) ? code : null;
}

// Gecerliyse null, degilse kullaniciya gosterilecek Turkce mesaj dondurur.
export function validateIsbn(input: string): string | null {
  const isbn = cleanIsbn(input);

  if (isbn.length === 0) return 'ISBN numarasını gir.';

  if (isbn.length === 10) {
    return isValidIsbn10(isbn) ? null : 'Geçersiz ISBN-10: kontrol hanesi hatalı.';
  }

  if (isbn.length === 13) {
    if (!/^\d{13}$/.test(isbn)) return 'ISBN-13 yalnızca rakamlardan oluşmalı.';
    if (!isbn.startsWith('978') && !isbn.startsWith('979')) {
      return 'Bu bir kitap ISBN\'i değil (978 veya 979 ile başlamalı).';
    }
    return isValidIsbn13Checksum(isbn) ? null : 'Geçersiz ISBN-13: kontrol hanesi hatalı.';
  }

  return 'ISBN 10 veya 13 haneli olmalı.';
}
