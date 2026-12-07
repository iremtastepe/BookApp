// Raf gorunumunun saf (arayuzden bagimsiz) hesaplari: kitap sirti olculeri, kapaksiz kitap tasarimi, raf
// yuksekligi, dekor secimi ve kitaplari siralara dizme. Her sey kitaptan turetilir; ayni kitap her acilista
// ayni gorunur. Olculer 390 pt genislikteki bir telefona gore verilir ve ekran genisligiyle olceklenir.

import { spinePalette } from '../theme/tokens';

const BASE_SCREEN = 390;
// Sirtlar arasi bosluk.
export const SPINE_GAP = 2;
// Rafta en uzun kitabin ustunde birakilan bosluk (ayrac ve dokununca kalkma payi).
export const SHELF_HEADROOM = 16;
// Basligin iki satira cikabildigi en dar sirt.
export const TWO_LINE_WIDTH = 34;

export type CoverlessStyle = 'cloth' | 'leather' | 'label';

export type SpineMetrics = {
  width: number;
  height: number;
  coverless: CoverlessStyle; // kapak kullanilamazsa
  palette: { background: string; text: string };
  fontSize: number;
};

// Ekran genisligine gore olcek (cok kucuk ve cok genis ekranlarda sinirli).
export const shelfScale = (screenWidth: number) => Math.min(1.3, Math.max(0.9, screenWidth / BASE_SCREEN));

// Ardisik id'ler benzer olcu almasin diye basit bir tam sayi karistirma.
export function mix(value: number, salt: number): number {
  let h = Math.imul(value ^ salt, 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

// Kalinlik sayfa sayisindan gelir: ~0,055 mm/sayfa kagit + ~3 mm kapak. Karekok egrisi sayesinde
// 1200 sayfalik kitap rafi yutmaz, 90 sayfalik novella da kaybolmaz. (Olceksiz, 390 pt icin.)
export function spineWidth(pageCount: number | null): number {
  if (pageCount === null || pageCount <= 0) return 32;
  const millimetres = pageCount * 0.055 + 3;
  return Math.min(48, Math.max(24, Math.round(12 + 4.6 * Math.sqrt(millimetres))));
}

// Gercek boyut bilgisi olmadigi icin uc baski sinifi: cep (%25), standart (%60), buyuk boy (%15).
function spineHeight(bookId: number): number {
  const roll = mix(bookId, 0x77b1) % 100;
  const base = roll < 25 ? 138 : roll < 85 ? 152 : 166;
  return base + (mix(bookId, 0x2c9e) % 7) - 3;
}

function coverlessStyle(bookId: number): CoverlessStyle {
  const roll = mix(bookId, 0x5a17) % 100;
  return roll < 45 ? 'cloth' : roll < 75 ? 'leather' : 'label';
}

// Sirtta baslik icin kalan uzunluk (ustte ve altta seritler / amblem icin bosluk birakilir).
export const titleLength = (height: number) => height - 44;

// Cormorant'in ortalama harf genisligi yaklasik 0,46 em.
const textWidth = (text: string, fontSize: number) => text.length * fontSize * 0.46;

export function spineMetrics(book: { bookId: number; pageCount: number | null; title: string }, scale: number): SpineMetrics {
  let width = Math.round(spineWidth(book.pageCount) * scale);
  const height = Math.round(spineHeight(book.bookId) * scale);
  const fontSize = Math.round((width >= 40 * scale ? 14 : 13) * Math.min(scale, 1.15));

  // Baslik tek satira sigmiyorsa ve sirt iki satir esiginin biraz altindaysa, sirt en fazla %25 kalinlasir
  // (baslik kucultulmez). Iki satira da sigmayan baslik kelime sinirinda "…" ile biter.
  const twoLine = Math.round(TWO_LINE_WIDTH * scale);
  if (width < twoLine && textWidth(book.title, fontSize) > titleLength(height) && width * 1.25 >= twoLine) {
    width = twoLine;
  }

  return {
    width,
    height,
    coverless: coverlessStyle(book.bookId),
    palette: spinePalette[mix(book.bookId, 0x1f3d) % spinePalette.length],
    fontSize,
  };
}

// Sigmayan basligi kelime sinirinda kisaltir; tek kelime bile sigmiyorsa harf sinirinda keser.
export function fitTitle(title: string, maxChars: number): string {
  const clean = title.trim();
  if (clean.length <= maxChars) return clean;
  const cut = clean.slice(0, Math.max(1, maxChars - 1));
  const space = cut.lastIndexOf(' ');
  const base = space >= maxChars * 0.5 ? cut.slice(0, space) : cut;
  return `${base.replace(/[\s,.:;–-]+$/, '')}…`;
}

// Sirtin basliga ayirdigi alana kac harf sigar (satir sayisi dahil).
export function titleCapacity(length: number, fontSize: number, lines: number): number {
  return Math.max(4, Math.floor((length / (fontSize * 0.46)) * lines));
}

// Yazarin soyadi (birden fazla yazar varsa ilki).
export function authorSurname(author: string): string {
  const first = author.split(/[,&;]| ve /)[0]?.trim() ?? '';
  const parts = first.split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] ?? '';
}

export type DecorKind = 'plant' | 'fern' | 'candle' | 'moon' | 'vase' | 'hourglass';

// Dolaptaki dekorlarin sirasi: raflar sirayla bunlari alir, ayni sus iki rafta tekrarlanmaz.
// Genis bosluga buyuk suslemeler, dar bosluga kucukler konur.
const LARGE: DecorKind[] = ['plant', 'fern', 'vase'];
const SMALL: DecorKind[] = ['candle', 'moon', 'hourglass'];
export const decorWidth: Record<DecorKind, number> = { plant: 52, fern: 46, vase: 34, candle: 30, moon: 40, hourglass: 26 };

// Bir raf icin, kalan bos alana gore dekor plani. used: daha once kullanilan dekorlar (tekrar etmesin).
export function planDecor(free: number, used: Set<DecorKind>): DecorKind[] {
  const pick = (pool: DecorKind[]) => {
    const kind = pool.find((candidate) => !used.has(candidate)) ?? null;
    if (kind) used.add(kind);
    return kind;
  };
  if (free >= 220) return [pick(LARGE), pick(SMALL)].filter((kind): kind is DecorKind => kind !== null);
  if (free >= 110) return [pick(LARGE) ?? pick(SMALL)].filter((kind): kind is DecorKind => kind !== null);
  if (free >= 60) return [pick(SMALL)].filter((kind): kind is DecorKind => kind !== null);
  return [];
}

// Kitaplari sirayi bozmadan, soldan saga raf genisligine sigacak sekilde siralara boler.
// Raf genisliginden buyuk tek bir oge de kendi sirasini alir.
export function packRows<T>(items: T[], widthOf: (item: T) => number, available: number, gap: number): T[][] {
  const rows: T[][] = [];
  let row: T[] = [];
  let used = 0;

  for (const item of items) {
    const width = widthOf(item);
    const next = row.length === 0 ? width : used + gap + width;
    if (row.length > 0 && next > available) {
      rows.push(row);
      row = [item];
      used = width;
    } else {
      row.push(item);
      used = next;
    }
  }

  if (row.length > 0) rows.push(row);
  return rows;
}
