// Lunera tasarim token'lari: renk paleti, ahsap ve piring tonlari, bosluk, kose, golge ve hareket olculeri.
// Ekranlar dogrudan bu dosyayi degil, `colors.ts` uzerinden gelen adlari kullanir; yeni bilesenler ikisini de
// kullanabilir. Renk degerleri yalnizca burada tanimlanir.

// Temel palet: parsomen zemin, bordo marka rengi, murekkep metin.
export const palette = {
  parchment: '#F7F0E6', // sayfa zemini
  paper: '#FCF7EF', // kart / yuzey (parsomen zeminden bir ton acik; parlak beyaz degil)
  cream: '#F3E9DA', // vurgu zeminleri, etiket plakalari
  blush: '#F8EDE6', // hafif bordo tonlu zemin
  linen: '#E8DCCD', // ince cizgiler

  bordeaux: '#6E1027', // ana marka rengi
  wine: '#4A0B1A', // bordonun koyusu (basili durum, acik zeminde metin)
  rose: '#B9868D', // gul kurusu (kesik cizgiler, sakin vurgular)
  forest: '#124733', // ikincil renk (ilerleme, basari)

  ink: '#2B2220', // ana metin
  inkMuted: '#6E625A', // ikincil metin (parsomen uzerinde ~5:1 kontrast)
  danger: '#A13D3D',
} as const;

// Kitaplik ahsabi ve piring detaylar. Ahsap, bordo marka rengiyle ayni aileden sicak bir maun tonudur;
// boylece ust bolumdeki bordo kontroller ile dolap ayni odanin parcasi gibi gorunur.
export const woodTones = {
  panelLight: '#EBDDC9', // dolabin arka panosu (ust)
  panelDark: '#E2D1BA', // arka panonun alt kismi
  frame: '#4A2620', // dolap govdesi, yan dikmeler, kornis
  frameLight: '#6A3A2E', // govdedeki ince isik cizgisi
  walnutDeep: '#4A2620',
  walnut: '#6E3B2C', // raf tahtasinin on kenari
  walnutLight: '#A9725A', // raf tahtasinin ust yuzu
  grain: '#5A2F23', // tahta damarlari
  highlight: '#C9987C', // tahta kenarindaki ince isik cizgisi
  brass: '#B8925A', // etiket, kitap tutucu
  brassLight: '#D9B979', // piring uzerindeki parlama
  brassDark: '#8C6A3A',
  gilt: '#C9A96A', // sirtlardaki yaldiz seritler
} as const;

// Okuma durumu renkleri (ReadingStatus sirasiyla: Okumadim, Okuyorum, Sirada, Okudum, Yarim biraktim).
export const statusPalette = ['#A9624F', '#6E1027', '#8A6A2F', '#124733', '#5B6B7A'] as const;

// Kapagi olmayan (veya uygun olmayan) kitaplarin sirt renkleri. Hepsi ayni doygunluk bandinda; yazi rengi
// her zeminde en az ~4.5:1 kontrast verecek sekilde secildi.
export const spinePalette = [
  { background: '#6E1027', text: '#F4E8D4' }, // bordo
  { background: '#1E4D3A', text: '#F4E8D4' }, // orman yesili
  { background: '#26344A', text: '#F4E8D4' }, // gece mavisi
  { background: '#8A6224', text: '#F4E8D4' }, // hardal
  { background: '#9A4F55', text: '#F7EEE4' }, // gul kurusu
  { background: '#5A3A2E', text: '#F4E8D4' }, // kakao
  { background: '#EADBC2', text: '#4A0B1A' }, // fildisi
  { background: '#5E4670', text: '#F4E8D4' }, // erik
  { background: '#A9B49A', text: '#1F2A18' }, // adacayi
  { background: '#33302E', text: '#F4E8D4' }, // antrasit
  { background: '#9C4A32', text: '#F7EEE4' }, // kiremit
  { background: '#4E6A7E', text: '#F4E8D4' }, // okyanus
] as const;

export const spacing = { xxs: 2, xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radii = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, pill: 999 } as const;

// Golgeler: iOS shadow* ve Android elevation birlikte. Cok sayida ogede (kitap sirtlari) kullanilmaz;
// sirtlarda derinlik kenar cizgisi ve renk tonuyla verilir.
const shadowColor = '#3B2418';
export const shadows = {
  soft: { shadowColor, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  raised: { shadowColor, shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 6 }, elevation: 5 },
  shelf: { shadowColor, shadowOpacity: 0.22, shadowRadius: 6, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
} as const;

// Hareket sureleri (ms). "Hareketi azalt" acikken animasyonlar atlanir.
export const motion = { fast: 120, base: 220, slow: 360 } as const;

// Yazi tipleri. Basliklar ve kitap sirtlari Cormorant Garamond, arayuz metinleri IBM Plex Sans.
// Cormorant'in harf govdesi kucuk oldugu icin ayni puntoda DM Serif'ten ~%12 kucuk gorunur; boyutlar buna gore.
// Turkce buyuk harf isaretleri (I, S, G ustundeki noktalar ve kancalar) kesilmesin diye serif metinlere dar
// lineHeight VERILMEZ; satir yuksekligi yazi tipinin kendi olculerinden gelir.
export const typefaces = {
  serif: 'CormorantGaramond_600SemiBold',
  serifBold: 'CormorantGaramond_700Bold',
  sans: 'IBMPlexSans_400Regular',
  italic: 'IBMPlexSans_400Regular_Italic',
  bold: 'IBMPlexSans_600SemiBold',
} as const;
