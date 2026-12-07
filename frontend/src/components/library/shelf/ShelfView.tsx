import { ReactNode, useCallback, useMemo } from 'react';
import { ActivityIndicator, FlatList, ListRenderItem, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';

import { ShelfKey } from '../../../api/library';
import { UserBookDto } from '../../../api/types';
import { LibraryShelfState } from '../../../hooks/useLibraryShelf';
import { colors, fonts } from '../../../theme/colors';
import { WoodTheme } from '../../../theme/woodThemes';
import {
  DecorKind,
  decorWidth,
  packRows,
  planDecor,
  SHELF_HEADROOM,
  shelfScale,
  SPINE_GAP,
  spineMetrics,
  SpineMetrics,
} from '../../../utils/bookshelf';
import { BookSpine } from './BookSpine';
import { Bookend, ShelfDecor } from './ShelfDecor';
import { Bay, Board, Bookcase, CASE_MARGIN, FRAME_WIDTH, useWoodTheme } from './Wood';

const SIDE_PADDING = 12;
const BOOKEND_WIDTH = 16;
const EMPTY_HEIGHT = 72;
const LOADING_HEIGHT = 120;
// Giris animasyonu yalnizca ilk gorunen birkac kitapta oynar.
const ANIMATED_ITEMS = 10;
// Dekorlarin en uzunu (bitki); dekorlu raf en az bu kadar yuksek olur.
const DECOR_HEIGHT = 82;
// Tek kitaplik gorunumunde dolap en az bu kadar raftan olusur; kitapsiz raflarda yalnizca susler durur.
const MIN_ROWS = 3;


type Props = {
  // 'all': tum kitaplar tek kitaplikta, alt alta dolan raflarda. 'shelves': her okuma durumu kendi rafinda.
  area: 'shelves' | 'all';
  shelves: LibraryShelfState[];
  width: number; // ekran genisligi
  theme: WoodTheme; // kitaplik rengi
  onPressBook: (book: UserBookDto) => void;
  onAdd: () => void;
  onOpenShelf: (key: ShelfKey) => void;
};

type Spine = { book: UserBookDto; metrics: SpineMetrics };

type Layout = { scale: number; inner: number };

const toSpines = (books: UserBookDto[], scale: number): Spine[] =>
  books.map((book) => ({ book, metrics: spineMetrics(book, scale) }));

const spinesWidth = (spines: Spine[]) => spines.reduce((sum, spine) => sum + spine.metrics.width + SPINE_GAP, 0);

// Bir rafin yuksekligi: icindeki en uzun kitap (veya dekor) + kucuk bir bosluk. Raflar ayni boyda olmak zorunda
// degil; kitaplar rafin cok kucuk bir bolumunde kalmaz.
function shelfHeight(tallest: number, decor: DecorKind[], scale: number): number {
  const decorTall = decor.length > 0 ? DECOR_HEIGHT * scale : 0;
  return Math.round(Math.max(tallest, decorTall) + SHELF_HEADROOM * scale);
}

// Raf gorunumu: butun kitaplar tek bir ahsap dolapta, sirtlari gorunecek sekilde durur. Varsayilan olarak tum
// kitaplar ayni kitapliga dizilir; filtreden "Raflara ayır" secilince her okuma durumu yana kayan ayri bir raf
// olur, tek bir durum secilince yalnizca o rafin kitaplari dizilir.
export function ShelfView({ area, shelves, width, theme, onPressBook, onAdd, onOpenShelf }: Props) {
  const scale = shelfScale(width);
  const layout: Layout = { scale, inner: width - CASE_MARGIN * 2 - FRAME_WIDTH * 2 - SIDE_PADDING * 2 };

  // Dekor plani dolap genelinde yapilir: ayni sus iki rafta tekrarlanmaz, yalnizca bos kalan alana konur.
  const plans = useMemo(() => {
    const used = new Set<DecorKind>();
    return shelves.map((shelf) => {
      const items = shelf.items ?? [];
      const spines = toSpines(items, scale);
      if (items.length === 0 || shelf.hasMore) return { spines, decor: [] as DecorKind[], free: 0 };
      const free = layout.inner - spinesWidth(spines) - BOOKEND_WIDTH * scale;
      return { spines, decor: planDecor(free / scale, used), free };
    });
  }, [shelves, scale, layout.inner]);

  if (area === 'all' || shelves.length === 1) {
    const shelf = shelves[0];
    return (
      <View style={styles.stack}>
        <Bookcase theme={theme}>
          <WrappedRows shelf={shelf} layout={layout} labeled={area === 'shelves'} onPressBook={onPressBook} onAdd={onAdd} />
        </Bookcase>
        <LoadMore shelf={shelf} />
      </View>
    );
  }

  return (
    <Bookcase theme={theme}>
      {shelves.map((shelf, index) => {
        const key = shelf.definition.key as ShelfKey;
        const plan = plans[index];
        return (
          <View key={key} style={shelf.stale && styles.stale}>
            <ShelfBody shelf={shelf} spines={plan.spines} decor={plan.decor} free={plan.free} layout={layout} onPressBook={onPressBook} onAdd={onAdd} />
            <Board label={shelf.definition.title} count={shelf.items !== null ? shelf.total : undefined} onPressLabel={() => onOpenShelf(key)} />
          </View>
        );
      })}
    </Bookcase>
  );
}

type BodyProps = {
  shelf: LibraryShelfState;
  spines: Spine[];
  decor: DecorKind[];
  free: number;
  layout: Layout;
  onPressBook: Props['onPressBook'];
  onAdd: () => void;
};

function ShelfBody({ shelf, spines, decor, free, layout, onPressBook, onAdd }: BodyProps) {
  if (shelf.items === null) {
    return (
      <Bay height={LOADING_HEIGHT}>
        <View style={styles.status}>
          {shelf.error !== null ? <ShelfError shelf={shelf} /> : <Spinner />}
        </View>
      </Bay>
    );
  }
  if (shelf.items.length === 0) return <EmptyShelf text={shelf.definition.emptyText} onAdd={onAdd} />;
  return <SpineShelf shelf={shelf} spines={spines} decor={decor} free={free} layout={layout} onPressBook={onPressBook} />;
}

// ---- Yana kayan raf (Raflara ayır) ----

function SpineShelf({ shelf, spines, decor, free, layout, onPressBook }: Omit<BodyProps, 'onAdd'>) {
  const { scale } = layout;
  const height = shelfHeight(Math.max(...spines.map((spine) => spine.metrics.height)), decor, scale);
  const renderItem = useCallback<ListRenderItem<Spine>>(
    ({ item, index }) => (
      <Appear index={index}>
        <BookSpine book={item.book} metrics={item.metrics} scale={scale} onPress={onPressBook} />
      </Appear>
    ),
    [onPressBook, scale],
  );

  return (
    <Bay height={height}>
      <FlatList
        horizontal
        data={spines}
        keyExtractor={(item) => String(item.book.id)}
        renderItem={renderItem}
        style={styles.fill}
        contentContainerStyle={styles.listContent}
        showsHorizontalScrollIndicator={false}
        initialNumToRender={14}
        maxToRenderPerBatch={10}
        windowSize={5}
        onEndReached={shelf.hasMore ? shelf.loadMore : undefined}
        onEndReachedThreshold={0.6}
        ListFooterComponent={<ShelfEnd shelf={shelf} decor={decor} free={free} scale={scale} />}
      />
    </Bay>
  );
}

// Rafin sonu: kitap tutucu ve kalan bos alana yayilan susler; daha fazla kitap varsa yukleme gostergesi.
function ShelfEnd({ shelf, decor, free, scale }: { shelf: LibraryShelfState; decor: DecorKind[]; free: number; scale: number }) {
  const decorTotal = decor.reduce((sum, kind) => sum + decorWidth[kind] * scale, 0);
  return (
    <View style={styles.shelfEnd}>
      <Bookend scale={scale} />
      {shelf.hasMore || (shelf.loading && shelf.items !== null) ? (
        <View style={styles.moreSpinner}>
          <Spinner />
        </View>
      ) : null}
      {shelf.error !== null ? <ShelfError shelf={shelf} /> : null}
      {decor.length > 0 ? (
        <View style={[styles.decorArea, { width: Math.max(decorTotal, free) }]}>
          {decor.map((kind) => (
            <ShelfDecor key={kind} kind={kind} scale={scale} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

// ---- Alt alta dolan raflar (tek kitaplik veya tek durum) ----

function WrappedRows({
  shelf,
  layout,
  labeled,
  onPressBook,
  onAdd,
}: {
  shelf: LibraryShelfState;
  layout: Layout;
  labeled: boolean;
  onPressBook: Props['onPressBook'];
  onAdd: () => void;
}) {
  const { scale, inner } = layout;
  const rows = useMemo(() => {
    const packed = packRows(toSpines(shelf.items ?? [], scale), (spine) => spine.metrics.width + SPINE_GAP, inner - BOOKEND_WIDTH * scale, 0);
    // Dekor kitaplarin bittigi son rafta ve (dolap kisa kalirsa) kitapsiz raflarda durur; ayni sus tekrarlanmaz.
    const used = new Set<DecorKind>();
    const filled = packed.map((row, index) => {
      const free = inner - spinesWidth(row) - BOOKEND_WIDTH * scale;
      const decor = index === packed.length - 1 && !shelf.hasMore ? planDecor(free / scale, used) : [];
      const tallest = Math.max(...row.map((spine) => spine.metrics.height));
      return { row, decor, height: shelfHeight(tallest, decor, scale) };
    });
    const extra = shelf.hasMore || packed.length === 0 ? 0 : Math.max(0, MIN_ROWS - packed.length);
    const spare = Array.from({ length: extra }, () => {
      const decor = planDecor(inner / scale, used);
      return { row: [] as Spine[], decor, height: shelfHeight(0, decor.length > 0 ? decor : ['plant'], scale) };
    });
    return [...filled, ...spare];
  }, [shelf.items, shelf.hasMore, scale, inner]);

  const label = labeled ? shelf.definition.title : undefined;
  const count = shelf.items !== null ? shelf.total : undefined;

  if (shelf.items === null || shelf.items.length === 0) {
    return (
      <View>
        {shelf.items === null ? (
          <Bay height={LOADING_HEIGHT}>
            <View style={styles.status}>
              {shelf.error !== null ? <ShelfError shelf={shelf} /> : <Spinner />}
            </View>
          </Bay>
        ) : (
          <EmptyShelf text={shelf.definition.emptyText} onAdd={onAdd} />
        )}
        <Board label={label} count={count} />
      </View>
    );
  }

  return (
    <View style={shelf.stale && styles.stale}>
      {rows.map(({ row, decor, height }, index) => {
        const last = index === rows.length - 1 || rows[index + 1].row.length === 0;
        return (
          <View key={row.length > 0 ? row[0].book.id : `spare-${index}`}>
            <Bay height={height}>
              <View style={styles.row}>
                {row.map((spine, position) => (
                  <Appear key={spine.book.id} index={index === 0 ? position : ANIMATED_ITEMS}>
                    <BookSpine book={spine.book} metrics={spine.metrics} scale={scale} onPress={onPressBook} />
                  </Appear>
                ))}
                {row.length > 0 && last ? <Bookend scale={scale} /> : null}
                {decor.length > 0 ? (
                  <View style={styles.decorFill}>
                    {decor.map((kind) => (
                      <ShelfDecor key={kind} kind={kind} scale={scale} />
                    ))}
                  </View>
                ) : null}
              </View>
            </Bay>
            <Board label={index === 0 ? label : undefined} count={index === 0 ? count : undefined} />
          </View>
        );
      })}
    </View>
  );
}

// ---- Ortak parcalar ----

function Appear({ index, children }: { index: number; children: ReactNode }) {
  if (index >= ANIMATED_ITEMS) return <>{children}</>;
  return <Animated.View entering={FadeInUp.delay(index * 30).duration(260)}>{children}</Animated.View>;
}

function Spinner() {
  return <ActivityIndicator color={useWoodTheme().accent} />;
}

// Bos raf: ince bir bolme, kisa bir cumle ve "Kitap ekle". Kitapsiz raf kocaman bir bosluk olusturmaz.
function EmptyShelf({ text, onAdd }: { text: string; onAdd: () => void }) {
  const theme = useWoodTheme();
  return (
    <Bay height={EMPTY_HEIGHT}>
      <View style={styles.empty}>
        <Text style={[styles.emptyText, { color: theme.textMuted }]} numberOfLines={2}>
          {text}
        </Text>
        <Pressable onPress={onAdd} accessibilityRole="button" hitSlop={8} style={[styles.addButton, { borderColor: theme.accent }]}>
          <Text style={[styles.addText, { color: theme.text }]}>Kitap ekle</Text>
        </Pressable>
      </View>
    </Bay>
  );
}

function ShelfError({ shelf }: { shelf: LibraryShelfState }) {
  const theme = useWoodTheme();
  return (
    <View style={styles.errorBox}>
      <Text style={[styles.errorText, { color: theme.text }]} numberOfLines={3}>
        {shelf.error}
      </Text>
      <Pressable onPress={() => void shelf.reload()} hitSlop={10} accessibilityRole="button">
        <Text style={[styles.retry, { color: theme.accent }]}>Tekrar dene</Text>
      </Pressable>
    </View>
  );
}

function LoadMore({ shelf }: { shelf: LibraryShelfState }) {
  if (!shelf.hasMore) return null;
  return (
    <Pressable style={styles.more} onPress={shelf.loadMore} disabled={shelf.loading} accessibilityRole="button">
      {shelf.loading ? (
        <ActivityIndicator color={colors.primary} />
      ) : (
        <Text style={styles.moreText}>Daha fazla göster ({shelf.total - (shelf.items?.length ?? 0)})</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stack: { gap: 14 },
  stale: { opacity: 0.5 },
  fill: { flex: 1 },
  listContent: { alignItems: 'flex-end', paddingHorizontal: SIDE_PADDING },
  row: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: SIDE_PADDING },
  status: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16 },
  shelfEnd: { flexDirection: 'row', alignItems: 'flex-end' },
  decorArea: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly' },
  decorFill: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-evenly' },
  moreSpinner: { height: 100, justifyContent: 'center', paddingHorizontal: 12 },
  empty: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: SIDE_PADDING + 6,
  },
  emptyText: { flex: 1, fontFamily: fonts.italic, fontSize: 13, lineHeight: 18 },
  addButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
  },
  addText: { fontFamily: fonts.bold, fontSize: 12 },
  errorBox: { alignItems: 'center', gap: 6, maxWidth: 220, paddingHorizontal: 10, alignSelf: 'center' },
  errorText: { fontFamily: fonts.sans, fontSize: 13, textAlign: 'center' },
  retry: { fontFamily: fonts.bold, fontSize: 13, textDecorationLine: 'underline' },
  more: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    marginHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  moreText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
});
