// Lunera tasarim token'lari: renk paleti, ahsap ve piring tonlari, bosluk, kose, golge ve hareket olculeri.
// Ekranlar dogrudan bu dosyayi degil, `colors.ts` uzerinden gelen adlari kullanir; yeni bilesenler ikisini de
// kullanabilir. Renk degerleri yalnizca burada tanimlanir.

// Marka renk temalari. Uygulamanin vurgu renkleri (ana renk, koyusu, ikincil renk ve acik tonlari) buradan
// gelir. Tema degistirmek icin yalnizca ACCENT satirini degistir: 'bordo' (eski) veya 'mor'.
const accentThemes = {
  bordo: {
    bordeaux: '#6E1027', // ana marka rengi
    wine: '#4A0B1A', // ana rengin koyusu (basili durum, acik zeminde metin)
    rose: '#B9868D', // gul kurusu (kesik cizgiler, sakin vurgular)
    forest: '#124733', // ikincil renk (ilerleme, basari)
    blush: '#F8EDE6', // ana renk tonlu cok acik zemin
    primaryTint: '#F0E1E1', // ana rengin acik tonu (avatar zemini)
    secondaryTint: '#EDF1EA', // ikincil rengin acik tonu (basari kutulari)
    track: 'rgba(74,11,26,0.14)', // ince ilerleme cizgisinin bos kismi
    reading: '#6E1027', // "Okuyorum" durum rengi
    read: '#124733', // "Okudum" durum rengi
    notStarted: '#A9624F', // "Okumadım" durum rengi
    nextUp: '#8A6A2F', // "Sırada" durum rengi
    didNotFinish: '#5B6B7A', // "Yarım bıraktım" durum rengi
  },
  mor: {
    bordeaux: '#4A3253',
    wine: '#2A1A30',
    rose: '#A48DAB',
    forest: '#2A1A30',
    blush: '#F3ECF1',
    primaryTint: '#E8DEEA',
    secondaryTint: '#ECE6EE',
    track: 'rgba(42,26,48,0.14)',
    reading: '#4A3253',
    // Mor temada butun okuma durumlari uygulamanin ana morudur (bordeaux ile ayni); durumlar etiket adiyla ayrilir.
    read: '#4A3253',
    notStarted: '#4A3253',
    nextUp: '#4A3253',
    didNotFinish: '#4A3253',
  },
} as const;

export type AccentName = keyof typeof accentThemes;
export const ACCENT: AccentName = 'mor';
const accent = accentThemes[ACCENT];

// Temel palet: parsomen zemin, marka rengi, murekkep metin.
export const palette = {
  parchment: '#F7F0E6', // sayfa zemini
  paper: '#FCF7EF', // kart / yuzey (parsomen zeminden bir ton acik; parlak beyaz degil)
  cream: '#F3E9DA', // vurgu zeminleri, etiket plakalari
  blush: accent.blush,
  linen: '#E8DCCD', // ince cizgiler

  bordeaux: accent.bordeaux, // ana marka rengi (adi tarihi; temaya gore bordo veya mor)
  wine: accent.wine,
  rose: accent.rose,
  forest: accent.forest, // ikincil renk (adi tarihi; temaya gore yesil veya koyu mor)
  primaryTint: accent.primaryTint,
  secondaryTint: accent.secondaryTint,
  track: accent.track,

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
export const statusPalette = [accent.notStarted, accent.reading, accent.nextUp, accent.read, accent.didNotFinish] as const;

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

// Ortak baslik olculeri: her ekranda ayni seviyedeki baslik ayni boyutta ve kalinlikta olsun.
//   screenTitle: sekme ekranlarinin ve ekleme akisinin buyuk basligi (Kitaplığım, Hedeflerim, İstatistikler, Kitap Ekle...)
//   barTitle:    geri dugmeli ust cubuktaki baslik (Kitabı Yönet, Arşiv...)
//   cardTitle:   kart basliklari (Son Bitirdiklerim, Aylık Okuma...)
export const titleSizes = {
  screenTitle: { fontFamily: typefaces.serifBold, fontSize: 34 },
  barTitle: { fontFamily: typefaces.serif, fontSize: 22 },
  cardTitle: { fontFamily: typefaces.serifBold, fontSize: 22 },
} as const;
