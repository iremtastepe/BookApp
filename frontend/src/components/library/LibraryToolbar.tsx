import { SymbolView, SymbolViewProps } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { FilterKey, filterOptions, SortKey, sortOptions } from '../../api/library';
import { LibraryViewMode } from '../../hooks/useLibraryViewMode';
import { colors, fonts } from '../../theme/colors';
import { AppInput } from '../AppInput';

export type LibraryArea = 'shelves' | 'all';

const areas: { key: LibraryArea; label: string }[] = [
  { key: 'shelves', label: 'Raflarım' },
  { key: 'all', label: 'Tüm Kitaplarım' },
];

const views: { mode: LibraryViewMode; label: string; icon: SymbolViewProps['name'] }[] = [
  { mode: 'shelf', label: 'Raf görünümü', icon: { ios: 'books.vertical', android: 'shelves', web: 'shelves' } },
  { mode: 'list', label: 'Liste görünümü', icon: { ios: 'list.bullet', android: 'view_list', web: 'view_list' } },
];

type Props = {
  mode: LibraryViewMode | null;
  onModeChange: (mode: LibraryViewMode) => void;
  query: string;
  onQueryChange: (query: string) => void;
  filter: FilterKey;
  onFilterChange: (filter: FilterKey) => void;
  sort: SortKey;
  onSortChange: (sort: SortKey) => void;
  area: LibraryArea;
  onAreaChange: (area: LibraryArea) => void;
  onAdd: () => void;
  onScan: () => void;
};

export function LibraryToolbar(props: Props) {
  const [sortOpen, setSortOpen] = useState(false);
  const sortLabel = sortOptions.find((option) => option.key === props.sort)?.label ?? '';

  return (
    <View style={styles.toolbar}>
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>
          Kitaplığım
        </Text>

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
                hitSlop={4}
                style={[styles.switchButton, selected && styles.selected]}>
                <SymbolView name={view.icon} size={18} tintColor={selected ? colors.surface : colors.primary} />
              </Pressable>
            );
          })}
        </View>

        <Pressable onPress={props.onScan} accessibilityRole="button" accessibilityLabel="ISBN tara" style={styles.round}>
          <SymbolView
            name={{ ios: 'barcode.viewfinder', android: 'qr_code_scanner', web: 'qr_code_scanner' }}
            size={20}
            tintColor={colors.primary}
          />
        </Pressable>
        <Pressable
          onPress={props.onAdd}
          accessibilityRole="button"
          accessibilityLabel="Kitap ekle"
          style={[styles.round, styles.selected]}>
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={20} tintColor={colors.surface} />
        </Pressable>
      </View>

      <View style={styles.areas} accessibilityRole="tablist">
        {areas.map((area) => {
          const selected = area.key === props.area;
          return (
            <Pressable
              key={area.key}
              onPress={() => props.onAreaChange(area.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.area, selected && styles.selected]}>
              <Text style={[styles.areaText, selected && styles.areaTextSelected]}>{area.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.searchRow}>
        <View style={styles.search}>
          <AppInput
            icon={{ ios: 'magnifyingglass', android: 'search', web: 'search' }}
            placeholder="Kitaplığında ara"
            accessibilityLabel="Kitaplığında ara"
            value={props.query}
            onChangeText={props.onQueryChange}
            returnKeyType="search"
          />
        </View>
        <Pressable
          onPress={() => setSortOpen((open) => !open)}
          accessibilityRole="button"
          accessibilityLabel={`Sırala: ${sortLabel}`}
          accessibilityState={{ expanded: sortOpen }}
          style={[styles.square, sortOpen && styles.selected]}>
          <SymbolView
            name={{ ios: 'arrow.up.arrow.down', android: 'swap_vert', web: 'swap_vert' }}
            size={21}
            tintColor={sortOpen ? colors.surface : colors.primary}
          />
        </Pressable>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {filterOptions.map((option) => {
          const selected = option.key === props.filter;
          return (
            <Pressable
              key={option.key}
              onPress={() => props.onFilterChange(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[styles.chip, selected && styles.selected]}>
              {option.key === 'favorites' ? (
                <SymbolView
                  name={{ ios: 'heart.fill', android: 'favorite', web: 'favorite' }}
                  size={14}
                  tintColor={selected ? colors.surface : colors.primary}
                />
              ) : null}
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{option.label}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {sortOpen ? (
        <View style={styles.sortMenu} accessibilityRole="radiogroup" accessibilityLabel="Sıralama">
          {sortOptions.map((option) => {
            const selected = option.key === props.sort;
            return (
              <Pressable
                key={option.key}
                onPress={() => {
                  props.onSortChange(option.key);
                  setSortOpen(false);
                }}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={styles.sortItem}>
                <Text style={[styles.sortText, selected && styles.sortTextSelected]}>{option.label}</Text>
                {selected ? (
                  <SymbolView name={{ ios: 'checkmark', android: 'check', web: 'check' }} size={16} tintColor={colors.primary} />
                ) : null}
              </Pressable>
            );
          })}
        </View>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  toolbar: { gap: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontFamily: fonts.serif, fontSize: 29, color: colors.primary },
  switch: {
    flexDirection: 'row',
    padding: 3,
    gap: 2,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  switchButton: { width: 36, height: 32, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.primary, borderColor: colors.primary },
  round: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.tint,
  },
  searchRow: { flexDirection: 'row', gap: 8 },
  search: { flex: 1, minWidth: 0 },
  square: {
    width: 50,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sortMenu: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  sortItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 8 },
  sortText: { fontFamily: fonts.sans, fontSize: 14, color: colors.text },
  sortTextSelected: { fontFamily: fonts.bold, color: colors.primary },
  areas: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  area: { flex: 1, minHeight: 36, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  areaText: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  areaTextSelected: { fontFamily: fonts.bold, color: colors.surface },
  chips: { gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 15,
    minHeight: 36,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipText: { fontFamily: fonts.sans, fontSize: 13, color: colors.text },
  chipTextSelected: { fontFamily: fonts.bold, color: colors.surface },
});
