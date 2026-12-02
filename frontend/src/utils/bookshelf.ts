// Raf gorunumunun saf (arayuzden bagimsiz) hesaplari: kitap sirti olculeri ve kitaplari siralara dizme.
// Olculer ve renk kitaptan turetilir; ayni kitap her acilista ayni gorunur.

import { spineColors } from '../theme/colors';

export const SPINE_MIN_WIDTH = 30;
export const SPINE_MAX_WIDTH = 52;
const SPINE_UNKNOWN_WIDTH = 36;
export const SPINE_MIN_HEIGHT = 132;
export const SPINE_MAX_HEIGHT = 172;

export type SpineStyle = {
  width: number;
  height: number;
  background: string;
  text: string;
};

// Ardisik id'ler benzer olcu almasin diye basit bir tam sayi karistirma.
function mix(value: number, salt: number): number {
  let h = Math.imul(value ^ salt, 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

// Kalinlik sayfa sayisindan gelir (yaklasik 100 sayfa = en ince, 800+ = en kalin).
export function spineWidth(pageCount: number | null): number {
  if (pageCount === null || pageCount <= 0) return SPINE_UNKNOWN_WIDTH;
  const ratio = Math.min(1, Math.max(0, (pageCount - 100) / 700));
  return Math.round(SPINE_MIN_WIDTH + ratio * (SPINE_MAX_WIDTH - SPINE_MIN_WIDTH));
}

export function spineStyle(bookId: number, pageCount: number | null): SpineStyle {
  const color = spineColors[mix(bookId, 0x1f3d) % spineColors.length];
  const height = SPINE_MIN_HEIGHT + (mix(bookId, 0x77b1) % (SPINE_MAX_HEIGHT - SPINE_MIN_HEIGHT + 1));
  return { width: spineWidth(pageCount), height, background: color.background, text: color.text };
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
