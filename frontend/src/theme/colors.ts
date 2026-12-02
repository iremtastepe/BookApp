export const colors = {
  background: '#FAF7F5',
  surface: '#FFFFFF',
  tint: '#FBF3F2',
  primary: '#6E1027',
  secondary: '#124733',
  text: '#2F2B2A',
  muted: '#6F6968',
  border: '#EDE4E1',
};

// Kitaplik raf gorunumu: ahsap tonlari ve kitap sirti renkleri (ana paletle uyumlu).
export const wood = {
  back: '#EFE3DA',
  top: '#B98B68',
  front: '#7A4E36',
  gilt: '#C9A96A',
};

// Okuma durumu renkleri (ReadingStatus sirasiyla): etiketler, "Tüm Kitaplarım" seritleri ve renk aciklamasi.
export const statusColors = ['#A9624F', '#6E1027', '#8A6A2F', '#124733', '#5B6B7A'] as const;

export const spineColors = [
  { background: '#6E1027', text: '#FBF3E9' },
  { background: '#124733', text: '#FBF3E9' },
  { background: '#7A5C28', text: '#FBF3E9' },
  { background: '#3F4F63', text: '#FBF3E9' },
  { background: '#9A4F52', text: '#FFFFFF' },
  { background: '#5A3A35', text: '#FBF3E9' },
  { background: '#D9C3A5', text: '#3B2A20' },
  { background: '#6B5878', text: '#FBF3E9' },
];

export const fonts = {
  serif: 'DMSerifText_400Regular',
  sans: 'IBMPlexSans_400Regular',
  italic: 'IBMPlexSans_400Regular_Italic',
  bold: 'IBMPlexSans_600SemiBold',
};