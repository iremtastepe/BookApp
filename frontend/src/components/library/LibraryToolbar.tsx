import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { FilterKey, filterOptions, SortKey, sortOptions } from '../../api/library';
import { LibraryViewMode } from '../../hooks/useLibraryViewMode';
import { fonts } from '../../theme/colors';
import { palette, titleSizes, woodTones } from '../../theme/tokens';
import { WoodTheme, WoodThemeId, woodThemes } from '../../theme/woodThemes';
import { statusInfo } from './bookInfo';

export type LibraryArea = 'shelves' | 'all';

const views: { mode: LibraryViewMode; label: string; icon: SymbolViewProps['name'] }[] = [
  { mode: 'shelf', label: 'Raf görünümü', icon: { ios: 'books.vertical', android: 'shelves', web: 'shelves' } },
  { mode: 'grid', label: 'Vitrin görünümü', icon: { ios: 'square.grid.3x2', android: 'grid_view', web: 'grid_view' } },
  { mode: 'list', label: 'Liste görünümü', icon: { ios: 'list.bullet', android: 'view_list', web: 'view_list' } },
];

// Kitapligin duzeni: tum kitaplar tek kitaplikta ya da her okuma durumu kendi rafinda.
const layouts: { area: LibraryArea; label: string; icon: SymbolViewProps['name'] }[] = [
  { area: 'all', label: 'Tek kitaplık', icon: { ios: 'books.vertical.fill', android: 'auto_stories', web: 'auto_stories' } },
  { area: 'shelves', label: 'Raflara ayır', icon: { ios: 'square.split.1x2', android: 'view_agenda', web: 'view_agenda' } },
];

type Props = {
  mode: LibraryViewMode | null;
  onModeChange: (mode: LibraryViewMode) => void;
  count: number | null; // gorunen kitap sayisi (yuklenene kadar null)
  query: string;
  onQueryChange: (query: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  area: LibraryArea;
  onAreaChange: (area: LibraryArea) => void;
  /** Arsiv ekranini acar. */
  onArchive: () => void;
  woodTheme: WoodTheme;
  onWoodThemeChange: (id: WoodThemeId) => void;
  onAdd: () => void;
  onScan: () => void;
};

type Menu = 'sort' | 'add' | 'wood' | null;

// Kitapligin ust bolumu: baslik, gorunum secici ve "+" (kitap ekle / ISBN tara); siralamali arama; kitapligin
// duzeni (Tek kitaplık / Raflara ayır) ve raf gorunumunde kitaplik rengi; en altta okuma durumu filtreleri.
export function LibraryToolbar(props: Props) {
  const [menu, setMenu] = useState<Menu>(null);
  const sortLabel = sortOptions.find((option) => option.key === props.sort)?.label ?? '';
  const toggle = (next: Exclude<Menu, null>) => setMenu((current) => (current === next ? null : next));
  const showWood = props.mode === 'shelf';

  return (
    <View style={styles.toolbar}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
            Kitaplığım
          </Text>
          <View style={styles.subtitleRow}>
            <View style={styles.rule} />
            <Text style={styles.subtitle}>{props.count !== null ? `${props.count} kitap` : ' '}</Text>
          </View>
        </View>

        <View style={styles.switch} accessibilityRole="radiogroup" accessibilityLabel="Görünüm">
          {views.map((view) => {
            const selected = props.mode === view.mode;
            return (
              <Pressable
                key={view.mode}
                onPress={() => props.onModeChange(view.mode)}
                accessibilityRole="radio"
                accessibilityLabel={view.label}
                accessibilityState={{ selected }}
                hitSlop={6}
                style={[styles.switchButton, selected && styles.switchSelected]}>
                <SymbolView name={view.icon} size={16} tintColor={selected ? palette.paper : woodTones.walnut} />
              </Pressable>
            );
          })}
        </View>

        <Pressable
          onPress={() => toggle('add')}
          accessibilityRole="button"
          accessibilityLabel="Kitap ekle"
          accessibilityState={{ expanded: menu === 'add' }}
          style={styles.add}>
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={19} tintColor={palette.paper} />
        </Pressable>
      </View>

      {menu === 'add' ? (
        <View style={styles.menu}>
          <MenuItem
            icon={{ ios: 'square.and.pencil', android: 'edit_note', web: 'edit_note' }}
            label="Kitap ekle"
            onPress={() => {
              setMenu(null);
              props.onAdd();
            }}
          />
          <View style={styles.menuDivider} />
          <MenuItem
            icon={{ ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }}
            label="ISBN tara"
            onPress={() => {
              setMenu(null);
              props.onScan();
            }}
          />
        </View>
      ) : null}

      <View style={styles.searchRow}>
        <View style={styles.search}>
          <SymbolView name={{ ios: 'magnifyingglass', android: 'search', web: 'search' }} size={17} tintColor={palette.inkMuted} />
          <TextInput
            style={styles.input}
            placeholder="Kitap veya yazar ara"
            placeholderTextColor={palette.inkMuted}
            accessibilityLabel="Kitaplığında ara"
            value={props.query}
            onChangeText={props.onQueryChange}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
          />
          {props.query !== '' ? (
            <Pressable onPress={() => props.onQueryChange('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Aramayı temizle">
              <SymbolView name={{ ios: 'xmark.circle.fill', android: 'cancel', web: 'cancel' }} size={16} tintColor={palette.inkMuted} />
            </Pressable>
          ) : null}
          <View style={styles.searchDivider} />
          <Pressable
            onPress={() => toggle('sort')}
            accessibilityRole="button"
            accessibilityLabel={`Sırala: ${sortLabel}`}
            accessibilityState={{ expanded: menu === 'sort' }}
            hitSlop={8}
            style={styles.iconButton}>
            <SymbolView
              name={{ ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' }}
              size={17}
              tintColor={menu === 'sort' ? palette.bordeaux : woodTones.walnut}
            />
          </Pressable>
        </View>
        {/* Arsiv: arama cubugunun yaninda, her zaman gorunur (eskiden Ana Sayfa'daki kisayoldaydi). */}
        <Pressable
          onPress={props.onArchive}
          accessibilityRole="button"
          accessibilityLabel="Arşivi aç"
          hitSlop={4}
          style={styles.archiveButton}>
          <SymbolView name={{ ios: 'archivebox', android: 'inventory_2', web: 'inventory_2' }} size={18} tintColor={woodTones.walnut} />
        </Pressable>
      </View>

      {menu === 'sort' ? (
        <View style={styles.menu} accessibilityRole="radiogroup" accessibilityLabel="Sıralama">
          {sortOptions.map((option) => {
            const selected = option.key === props.sort;
            return (
              <Pressable
                key={option.key}
                onPress={() => {
                  props.onSortChange(option.key);
                  setMenu(null);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={styles.menuItem}>
                <Text style={[styles.menuText, selected && styles.menuTextSelected]}>{option.label}</Text>
                {selected ? (
                  <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={15} tintColor={palette.bordeaux} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {/* Duzen: genis, iki parcali secici; yaninda (raf gorunumunde) kitaplik rengi. */}
      <View style={styles.layoutRow}>
        <View style={styles.segmented} accessibilityRole="radiogroup" accessibilityLabel="Kitaplık düzeni">
          {layouts.map((layout) => {
            const selected = props.area === layout.area;
            return (
              <Pressable
                key={layout.area}
                onPress={() => props.onAreaChange(layout.area)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.segment, selected && styles.segmentSelected]}>
                <SymbolView name={layout.icon} size={15} tintColor={selected ? palette.paper : woodTones.walnut} />
                <Text style={[styles.segmentText, selected && styles.segmentTextSelected]} numberOfLines={1}>
                  {layout.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {showWood ? (
          <Pressable
            onPress={() => toggle('wood')}
            accessibilityRole="button"
            accessibilityLabel={`Kitaplık rengi: ${props.woodTheme.label}`}
            accessibilityState={{ expanded: menu === 'wood' }}
            hitSlop={4}
            style={[styles.woodButton, menu === 'wood' && styles.woodButtonOpen]}>
            <Swatch theme={props.woodTheme} size={30} />
          </Pressable>
        ) : null}
      </View>

      {showWood && menu === 'wood' ? (
        <View style={[styles.menu, styles.woodPanel]}>
          <Text style={styles.panelTitle}>Kitaplık rengi</Text>
          <View style={styles.swatches} accessibilityRole="radiogroup" accessibilityLabel="Kitaplık rengi">
            {woodThemes.map((theme) => {
              const selected = theme.id === props.woodTheme.id;
              return (
                <Pressable
                  key={theme.id}
                  onPress={() => props.onWoodThemeChange(theme.id)}
                  accessibilityRole="radio"
                  accessibilityLabel={theme.label}
                  accessibilityState={{ selected }}
                  style={styles.swatchOption}>
                  <View style={[styles.swatchRing, selected && styles.swatchRingSelected]}>
                    <Swatch theme={theme} size={40} />
                    {selected ? (
                      <View style={styles.swatchCheck}>
                        <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={12} tintColor={palette.paper} />
                      </View>
                    ) : null}
                  </View>
                  <Text style={[styles.swatchLabel, selected && styles.swatchLabelSelected]} numberOfLines={1}>
                    {theme.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Okuma durumu: her zaman gorunen, renk noktali filtreler. */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {filterOptions.map((option) => {
          const selected = option.key === props.filter;
          const dot = option.statuses.length === 1 && option.key !== 'favorites' ? statusInfo(option.statuses[0]).accent : null;
          return (
            <Pressable
              key={option.key}
              onPress={() => props.onFilterChange(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              hitSlop={{ top: 6, bottom: 6 }}
              style={[styles.chip, selected && styles.chipSelected]}>
              {option.key === 'favorites' ? (
                <SymbolView
                  name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
                  size={11}
                  tintColor={selected ? palette.paper : palette.bordeaux}
                />
              ) : dot !== null ? (
                <View style={[styles.dot, { backgroundColor: selected ? palette.paper : dot }]} />
              ) : null}
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

// Kitaplik rengi ornegi: ustte arka pano, altta raf rengi.
function Swatch({ theme, size }: { theme: WoodTheme; size: number }) {
  return (
    <View style={[styles.swatch, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={{ flex: 3, backgroundColor: theme.swatch[0] }} />
      <View style={{ flex: 2, backgroundColor: theme.swatch[1] }} />
    </View>
  );
}

function MenuItem({ icon, label, onPress }: { icon: SymbolViewProps['name']; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={styles.menuItem}>
      <SymbolView name={icon} size={17} tintColor={palette.bordeaux} />
      <Text style={[styles.menuText, styles.flex]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 12 },
  flex: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heading: { flex: 1, minWidth: 0 },
  title: { ...titleSizes.screenTitle, color: palette.bordeaux },
  subtitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -2 },
  rule: { width: 16, height: 1.5, borderRadius: 1, backgroundColor: woodTones.gilt },
  subtitle: { fontFamily: fonts.sans, fontSize: 12, color: palette.inkMuted },
  switch: {
    flexDirection: 'row',
    padding: 3,
    gap: 1,
    borderRadius: 999,
    backgroundColor: '#EFE4D4',
  },
  switchButton: { width: 32, height: 28, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  switchSelected: { backgroundColor: woodTones.walnut },
  add: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.bordeaux,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  archiveButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.paper,
    borderWidth: 1,
    borderColor: palette.linen,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 22,
    backgroundColor: palette.paper,
    borderWidth: 1,
    borderColor: palette.linen,
  },
  input: { flex: 1, height: '100%', fontFamily: fonts.sans, fontSize: 15, color: palette.ink },
  searchDivider: { width: 1, height: 20, backgroundColor: palette.linen },
  iconButton: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  menu: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: palette.linen,
    backgroundColor: palette.paper,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  menuDivider: { height: 1, backgroundColor: palette.linen },
  menuItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 10 },
  menuText: { fontFamily: fonts.sans, fontSize: 14, color: palette.ink },
  menuTextSelected: { fontFamily: fonts.bold, color: palette.bordeaux },
  layoutRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segmented: {
    flex: 1,
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: 16,
    backgroundColor: '#EFE4D4',
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    minHeight: 40,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  segmentSelected: {
    backgroundColor: palette.bordeaux,
    shadowColor: palette.wine,
    shadowOpacity: 0.25,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
  segmentText: { fontFamily: fonts.bold, fontSize: 14, color: woodTones.walnut },
  segmentTextSelected: { color: palette.paper },
  woodButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EFE4D4',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  woodButtonOpen: { borderColor: palette.bordeaux },
  woodPanel: { paddingVertical: 12, gap: 10 },
  panelTitle: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', color: palette.inkMuted },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  swatchOption: { width: '31%', alignItems: 'center', gap: 5 },
  swatchRing: { padding: 3, borderRadius: 26, borderWidth: 2, borderColor: 'transparent' },
  swatchRingSelected: { borderColor: palette.bordeaux },
  swatch: { overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(40,16,8,0.35)' },
  swatchCheck: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.bordeaux,
  },
  swatchLabel: { fontFamily: fonts.sans, fontSize: 12, color: palette.ink },
  swatchLabelSelected: { fontFamily: fonts.bold, color: palette.bordeaux },
  chips: { gap: 6, alignItems: 'center' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 34,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.linen,
    backgroundColor: palette.paper,
  },
  chipSelected: { backgroundColor: palette.bordeaux, borderColor: palette.bordeaux },
  dot: { width: 7, height: 7, borderRadius: 4 },
  chipText: { fontFamily: fonts.sans, fontSize: 13, color: palette.ink },
  chipTextSelected: { fontFamily: fonts.bold, color: palette.paper },
});
