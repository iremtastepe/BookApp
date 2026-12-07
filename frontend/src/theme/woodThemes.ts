// Kitaplik renkleri: dogal ahsaplar ve boyali ahsaplar (Krem, Lacivert, Orman yeşili, Bordo). Her secenegin
// kendi ozgun ahsap dokulari vardir (assets/images/wood): arka pano, yatay damar (raf kenari, kornis, kaide) ve
// dikey damar (yan dikmeler). Acik renkli kitapliklarda yazilar koyu,
// golgeler daha hafiftir.

import { ImageSourcePropType } from 'react-native';

export type WoodThemeId = 'walnut' | 'honey' | 'mahogany' | 'oak' | 'ebony' | 'cream' | 'navy' | 'forest' | 'bordeaux';

export type WoodTheme = {
  id: WoodThemeId;
  label: string;
  swatch: [string, string]; // secicideki daire: pano ve raf rengi
  back: ImageSourcePropType;
  grainH: ImageSourcePropType;
  grainV: ImageSourcePropType;
  frame: string; // doku yuklenene kadar gorunen govde rengi
  shade: number; // golge yogunlugu (1 = koyu ahsap)
  text: string; // ahsap uzerindeki yazi
  textMuted: string;
  accent: string; // dugme cercevesi, yukleme gostergesi
};

const LIGHT_TEXT = { text: '#F3E6D3', textMuted: '#D9C4A8', accent: '#D9B979' };
const DARK_TEXT = { text: '#3E2418', textMuted: '#6A4A36', accent: '#8C5A3A' };

export const woodThemes: WoodTheme[] = [
  {
    id: 'walnut',
    label: 'Ceviz',
    swatch: ['#84492A', '#B0683A'],
    back: require('../../assets/images/wood/walnut-back.png'),
    grainH: require('../../assets/images/wood/walnut-grain-h.png'),
    grainV: require('../../assets/images/wood/walnut-grain-v.png'),
    frame: '#6E3B24',
    shade: 1,
    ...LIGHT_TEXT,
  },
  {
    id: 'honey',
    label: 'Bal meşe',
    swatch: ['#AA602A', '#D68A46'],
    back: require('../../assets/images/wood/honey-back.png'),
    grainH: require('../../assets/images/wood/honey-grain-h.png'),
    grainV: require('../../assets/images/wood/honey-grain-v.png'),
    frame: '#8E5124',
    shade: 0.9,
    ...LIGHT_TEXT,
  },
  {
    id: 'mahogany',
    label: 'Maun',
    swatch: ['#642A22', '#924232'],
    back: require('../../assets/images/wood/mahogany-back.png'),
    grainH: require('../../assets/images/wood/mahogany-grain-h.png'),
    grainV: require('../../assets/images/wood/mahogany-grain-v.png'),
    frame: '#5A261E',
    shade: 1,
    ...LIGHT_TEXT,
  },
  {
    id: 'oak',
    label: 'Açık meşe',
    swatch: ['#C09A6E', '#DEBC92'],
    back: require('../../assets/images/wood/oak-back.png'),
    grainH: require('../../assets/images/wood/oak-grain-h.png'),
    grainV: require('../../assets/images/wood/oak-grain-v.png'),
    frame: '#B08A60',
    shade: 0.55,
    ...DARK_TEXT,
  },
  {
    id: 'ebony',
    label: 'Koyu ceviz',
    swatch: ['#3E281E', '#603E2C'],
    back: require('../../assets/images/wood/ebony-back.png'),
    grainH: require('../../assets/images/wood/ebony-grain-h.png'),
    grainV: require('../../assets/images/wood/ebony-grain-v.png'),
    frame: '#3A251B',
    shade: 1,
    ...LIGHT_TEXT,
  },
  {
    id: 'cream',
    label: 'Krem',
    swatch: ['#EADECA', '#8A4834'],
    back: require('../../assets/images/wood/cream-back.png'),
    grainH: require('../../assets/images/wood/cream-grain-h.png'),
    grainV: require('../../assets/images/wood/cream-grain-v.png'),
    frame: '#7A3E2C',
    shade: 0.45,
    ...DARK_TEXT,
  },
  {
    id: 'navy',
    label: 'Lacivert',
    swatch: ['#1E2A46', '#304066'],
    back: require('../../assets/images/wood/navy-back.png'),
    grainH: require('../../assets/images/wood/navy-grain-h.png'),
    grainV: require('../../assets/images/wood/navy-grain-v.png'),
    frame: '#28365A',
    shade: 0.85,
    ...LIGHT_TEXT,
  },
  {
    id: 'forest',
    label: 'Orman yeşili',
    swatch: ['#1A3A2E', '#2A5442'],
    back: require('../../assets/images/wood/forest-back.png'),
    grainH: require('../../assets/images/wood/forest-grain-h.png'),
    grainV: require('../../assets/images/wood/forest-grain-v.png'),
    frame: '#224638',
    shade: 0.85,
    ...LIGHT_TEXT,
  },
  {
    id: 'bordeaux',
    label: 'Bordo',
    swatch: ['#541624', '#762234'],
    back: require('../../assets/images/wood/bordeaux-back.png'),
    grainH: require('../../assets/images/wood/bordeaux-grain-h.png'),
    grainV: require('../../assets/images/wood/bordeaux-grain-v.png'),
    frame: '#64202C',
    shade: 0.9,
    ...LIGHT_TEXT,
  },
];

export const defaultWoodTheme = woodThemes[0];

export const woodTheme = (id: string | null | undefined): WoodTheme =>
  woodThemes.find((theme) => theme.id === id) ?? defaultWoodTheme;
