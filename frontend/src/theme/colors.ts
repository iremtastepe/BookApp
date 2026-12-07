// Ekranlarin kullandigi renk ve yazi tipi adlari. Degerler `tokens.ts`ten gelir.

import { palette, spinePalette, statusPalette, typefaces, woodTones } from './tokens';

export const colors = {
  background: palette.parchment,
  surface: palette.paper,
  tint: palette.blush,
  primary: palette.bordeaux,
  secondary: palette.forest,
  text: palette.ink,
  muted: palette.inkMuted,
  border: palette.linen,
};

// Kitaplik raf gorunumu: ahsap tonlari ve yaldiz.
export const wood = {
  back: woodTones.panelLight,
  top: woodTones.walnutLight,
  front: woodTones.walnut,
  gilt: woodTones.gilt,
};

// Okuma durumu renkleri (ReadingStatus sirasiyla): etiketler, "Tüm Kitaplarım" seritleri ve renk aciklamasi.
export const statusColors = statusPalette;

export const spineColors = spinePalette;

export const fonts = typefaces;
