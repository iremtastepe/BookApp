// Ana Sayfa rafi: "Şu An Okuduklarım". Kitapligim'daki dolabin aynisidir (ayni ahsap dokulari ve secilen renk);
// okunan kitaplar kapagi one donuk durur, altlarinda ilerleme etiketi vardir. Iki yanda susleme amacli kitap
// sirtlari ve raf susleri, dolabin ustunde saksi ve vazo durur.

import { memo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { UserBookDto } from '../../api/types';
import { fonts, spineColors } from '../../theme/colors';
import { palette, woodTones } from '../../theme/tokens';
import { WoodTheme } from '../../theme/woodThemes';
import { DecorKind } from '../../utils/bookshelf';
import { BookCover } from '../BookCover';
import { ShelfDecor } from '../library/shelf/ShelfDecor';
import { Bay, Board, Bookcase, CASE_MARGIN, FRAME_WIDTH } from '../library/shelf/Wood';

const PLAQUE_SPACE = 50; // bolmenin ustunde etikete ayrilan yer
const PILL_SPACE = 16; // kapagin altindan tasan ilerleme etiketi
const GAP = 18;
// Bir yandaki suslerin olcek 1'deki genisligi: iki kitap sirti (13 + 18), bir raf susu (~26) ve aralar.
const SIDE_UNITS = 62;

type Props = {
  width: number; // dolabin yerlestigi alanin genisligi
  theme: WoodTheme;
  books: UserBookDto[] | null; // null: yukleniyor
  error: string | null;
  onRetry: () => void;
  onOpen: (book: UserBookDto) => void;
  onAdd: () => void;
  onSeeAll: () => void;
};

export function ReadingShelf({ width, theme, books, error, onRetry, onOpen, onAdd, onSeeAll }: Props) {
  const inner = width - CASE_MARGIN * 2 - FRAME_WIDTH * 2;
  // Her ekran boyutunda ayni duzen: once iki yandaki suslere (iki sirt + bir sus) yer ayrilir, kapaklar kalan
  // alana sigar. Boylece telefonda da tablette de yan susler tam gorunur; yalnizca olcek degisir.
  const scale = Math.min(1, Math.max(0.65, inner / 400));
  const sideWidth = SIDE_UNITS * scale;
  const coverWidth = Math.min(112, Math.floor((inner - sideWidth * 2 - GAP - 12) / 2));
  const coverHeight = Math.round(coverWidth * 1.5);
  const bayHeight = PLAQUE_SPACE + coverHeight + PILL_SPACE;

  return (
    <View>
      {/* Dolabin ustundeki susler */}
      <View style={styles.topDecor} pointerEvents="none">
        <ShelfDecor kind="plant" scale={scale * 0.7} />
        <ShelfDecor kind="vase" scale={scale * 0.7} />
      </View>

      <Bookcase theme={theme}>
        <Bay height={bayHeight}>
          <View style={styles.bay}>
            <Pressable onPress={onSeeAll} accessibilityRole="button" accessibilityLabel="Şu an okuduklarım, tümünü gör" style={styles.plaqueWrap}>
              <View style={styles.plaque}>
                <Text style={styles.sparkle}>✦</Text>
                <Text style={styles.plaqueText}>Şu An Okuduklarım</Text>
                <Text style={styles.sparkle}>✦</Text>
              </View>
            </Pressable>

            <View style={styles.row}>
              <Side align="flex-end" decor="candle" spines={[0, 7]} scale={scale} />

              <View style={[styles.center, { minWidth: coverWidth * 2 + GAP, minHeight: coverHeight + PILL_SPACE }]}>
                {books === null ? (
                  error !== null ? (
                    <Message text={error} action="Tekrar dene" onPress={onRetry} theme={theme} />
                  ) : (
                    <ActivityIndicator color={theme.accent} />
                  )
                ) : books.length === 0 ? (
                  <Message text="Şu an okuduğun bir kitap yok." action="Kitap ekle" onPress={onAdd} theme={theme} />
                ) : (
                  books.map((book) => <FacingBook key={book.id} book={book} width={coverWidth} height={coverHeight} onOpen={onOpen} />)
                )}
              </View>

              <Side align="flex-start" decor="hourglass" spines={[10, 5]} scale={scale} />
            </View>
          </View>
        </Bay>
        <Board />
      </Bookcase>
    </View>
  );
}

// Kapagi one donuk kitap ve altindaki ilerleme etiketi.
const FacingBook = memo(function FacingBook({
  book,
  width,
  height,
  onOpen,
}: {
  book: UserBookDto;
  width: number;
  height: number;
  onOpen: (book: UserBookDto) => void;
}) {
  const percent = book.progressPercentage === null ? null : Math.max(0, Math.min(100, Math.round(book.progressPercentage)));
  return (
    <Pressable
      onPress={() => onOpen(book)}
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.author}${percent !== null ? `, yüzde ${percent}` : ''}`}
      style={({ pressed }) => [styles.book, pressed && styles.pressed]}>
      <View style={styles.coverShadow}>
        <BookCover title={book.title} uri={book.coverImageUrl} width={width} height={height} radius={3} fontSize={12} />
      </View>
      <View style={[styles.pill, { width: width - 6 }]}>
        <Text style={styles.pillText}>{percent !== null ? `%${percent}` : '–'}</Text>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${percent ?? 0}%` }]} />
        </View>
      </View>
    </Pressable>
  );
});

// Kapaklarin iki yanindaki sus: birkac kitap sirti ve bir raf susu. Yer kalmazsa dis kenardan kirpilir.
function Side({ align, decor, spines, scale }: { align: 'flex-start' | 'flex-end'; decor: DecorKind; spines: number[]; scale: number }) {
  const books = spines.map((index, i) => <DecorSpine key={index} color={index} height={(78 + ((i * 11) % 20)) * scale} width={(13 + ((i * 5) % 6)) * scale} />);
  const ornament = <ShelfDecor key="decor" kind={decor} scale={scale * 0.85} />;
  return (
    <View style={[styles.side, { justifyContent: align }]} pointerEvents="none">
      {align === 'flex-end' ? [ornament, ...books] : [...books, ornament]}
    </View>
  );
}

function DecorSpine({ color, height, width }: { color: number; height: number; width: number }) {
  const spine = spineColors[color % spineColors.length];
  return (
    <View style={[styles.spine, { width, height, backgroundColor: spine.background }]}>
      <View style={[styles.band, { top: 8 }]} />
      <View style={[styles.band, { top: 12 }]} />
      <View style={[styles.band, { bottom: 10 }]} />
      <View style={styles.spineLight} />
    </View>
  );
}

function Message({ text, action, onPress, theme }: { text: string; action: string; onPress: () => void; theme: WoodTheme }) {
  return (
    <View style={styles.message}>
      <Text style={[styles.messageText, { color: theme.text }]} numberOfLines={3}>
        {text}
      </Text>
      <Pressable onPress={onPress} hitSlop={8} accessibilityRole="button" style={[styles.messageButton, { borderColor: theme.accent }]}>
        <Text style={[styles.messageAction, { color: theme.text }]}>{action}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  topDecor: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: CASE_MARGIN + 18,
    marginBottom: -2,
  },
  bay: { flex: 1 },
  plaqueWrap: { position: 'absolute', top: 10, left: 0, right: 0, alignItems: 'center' },
  plaque: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: palette.wine,
    borderWidth: 1.5,
    borderColor: woodTones.gilt,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  plaqueText: { fontFamily: fonts.serifBold, fontSize: 17, color: '#F4E8D4' },
  sparkle: { fontSize: 10, color: woodTones.brassLight },
  row: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'flex-end' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', overflow: 'hidden', gap: 1 },
  center: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: GAP, paddingHorizontal: 6 },
  book: { alignItems: 'center' },
  pressed: { transform: [{ scale: 0.97 }] },
  coverShadow: {
    borderRadius: 3,
    shadowColor: '#120600',
    shadowOpacity: 0.45,
    shadowRadius: 8,
    shadowOffset: { width: 3, height: 6 },
    elevation: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: -PILL_SPACE + 2,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: '#FBF4E8',
    borderWidth: 1,
    borderColor: woodTones.brass,
  },
  pillText: { fontFamily: fonts.bold, fontSize: 12, color: palette.wine },
  track: { flex: 1, height: 5, borderRadius: 3, backgroundColor: '#E8DCCD', overflow: 'hidden' },
  fill: { height: 5, borderRadius: 3, backgroundColor: palette.bordeaux },
  spine: { borderTopLeftRadius: 2, borderTopRightRadius: 2, overflow: 'hidden' },
  band: { position: 'absolute', left: 1, right: 1, height: 1.5, backgroundColor: woodTones.gilt, opacity: 0.85 },
  spineLight: { position: 'absolute', left: 1, top: 0, bottom: 0, width: 2, backgroundColor: 'rgba(255,255,255,0.18)' },
  message: { alignItems: 'center', gap: 8, paddingBottom: 18, maxWidth: 200 },
  messageText: { fontFamily: fonts.italic, fontSize: 13, textAlign: 'center' },
  messageButton: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999, borderWidth: 1 },
  messageAction: { fontFamily: fonts.bold, fontSize: 12 },
});
