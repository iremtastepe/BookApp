// Kitaplik ekraninin kullandigi GET /api/Library cagrisi ve raf tanimlari.

import { api } from './client';
import { LibrarySortBy, LibrarySortDirection, PagedResponse, ReadingStatus, UserBookDto } from './types';

// Backend'in kabul ettigi en buyuk sayfa boyutu.
export const LIBRARY_PAGE_SIZE = 50;

export type ShelfKey = 'unread' | 'reading' | 'nextUp' | 'read' | 'dnf';

export type ShelfDefinition = {
  key: ShelfKey | 'all';
  title: string;
  statuses: ReadingStatus[]; // boş liste: durum süzgeci yok
  emptyText: string;
};

// Her raf ayri bir istektir; boylece raf sayilari (totalCount) ve sayfalama dogru kalir.
export const shelves: Record<ShelfKey, ShelfDefinition> = {
  // "Okumadım" ortak kategoridir: NotStarted ve NextUp birlikte durur, kitaplarin gercek durumu degismez.
  unread: {
    key: 'unread',
    title: 'Okumadım',
    statuses: [ReadingStatus.NotStarted, ReadingStatus.NextUp],
    emptyText: 'Henüz okumadığın kitaplar bu rafta durur.',
  },
  reading: {
    key: 'reading',
    title: 'Okuyorum',
    statuses: [ReadingStatus.Reading],
    emptyText: 'Şu anda okuduğun kitap yok.',
  },
  nextUp: {
    key: 'nextUp',
    title: 'Sıradakiler',
    statuses: [ReadingStatus.NextUp],
    emptyText: 'Sırasını bekleyen kitabın yok.',
  },
  read: {
    key: 'read',
    title: 'Okuduklarım',
    statuses: [ReadingStatus.Read],
    emptyText: 'Bitirdiğin kitaplar bu rafta birikecek.',
  },
  dnf: {
    key: 'dnf',
    title: 'Yarım Bıraktıklarım',
    statuses: [ReadingStatus.DidNotFinish],
    emptyText: 'Yarım bıraktığın kitap yok.',
  },
};

// "Raflarım" alanindaki raflarin ekrandaki sirasi.
// "Siradakiler" rafi yalnizca kendi filtresinde acilir; "Tumu"nde bu kitaplar "Okumadim" rafindadir.
export const shelfOrder: ShelfKey[] = ['unread', 'reading', 'read', 'dnf'];

// "Tüm Kitaplarım": durum ayrimi olmayan tek kitaplik.
export const allBooks: ShelfDefinition = {
  key: 'all',
  title: 'Tüm Kitaplarım',
  statuses: [],
  emptyText: 'Kitaplığın henüz boş.',
};

// Filtre dugmeleri. shelves: "Raflarim"da gosterilecek raflar; statuses: "Tum Kitaplarim"da istenecek
// durumlar (bos = hepsi). "Okumadiklarim" iki durumu birlikte kapsar.
export type FilterKey = 'all' | 'unread' | 'reading' | 'nextUp' | 'read' | 'dnf' | 'favorites';

export const filterOptions: { key: FilterKey; label: string; shelves: ShelfKey[]; statuses: ReadingStatus[] }[] = [
  { key: 'all', label: 'Tümü', shelves: shelfOrder, statuses: [] },
  {
    key: 'unread',
    label: 'Okumadıklarım',
    shelves: ['unread'],
    statuses: [ReadingStatus.NotStarted, ReadingStatus.NextUp],
  },
  { key: 'reading', label: 'Okuyorum', shelves: ['reading'], statuses: [ReadingStatus.Reading] },
  { key: 'nextUp', label: 'Sıradakiler', shelves: ['nextUp'], statuses: [ReadingStatus.NextUp] },
  { key: 'read', label: 'Okuduklarım', shelves: ['read'], statuses: [ReadingStatus.Read] },
  { key: 'dnf', label: 'Yarım Bıraktıklarım', shelves: ['dnf'], statuses: [ReadingStatus.DidNotFinish] },
  // Favoriler yalnizca "Okuduklarim" kitaplarindadir.
  { key: 'favorites', label: 'Favorilerim', shelves: ['read'], statuses: [ReadingStatus.Read] },
];

export const filterOption = (key: FilterKey) => filterOptions.find((option) => option.key === key) ?? filterOptions[0];

export const toFilterKey = (value: string | undefined): FilterKey =>
  filterOptions.find((option) => option.key === value)?.key ?? 'all';

// "Tüm Kitaplarım" sorgusunun her filtre icin SABIT tanimi (useLibraryShelf tanimin degismedigini varsayar).
export const allBooksByFilter = Object.fromEntries(
  filterOptions.map((option) => [option.key, { ...allBooks, statuses: option.statuses }]),
) as Record<FilterKey, ShelfDefinition>;

export type SortKey = 'newest' | 'oldest' | 'title' | 'rating';

export const sortOptions: { key: SortKey; label: string; sortBy: LibrarySortBy; sortDir: LibrarySortDirection }[] = [
  { key: 'newest', label: 'En yeni eklenen', sortBy: 'AddedAt', sortDir: 'Desc' },
  { key: 'oldest', label: 'En eski eklenen', sortBy: 'AddedAt', sortDir: 'Asc' },
  { key: 'title', label: 'Kitap adı (A-Z)', sortBy: 'Title', sortDir: 'Asc' },
  { key: 'rating', label: 'En yüksek puan', sortBy: 'Rating', sortDir: 'Desc' },
];

export type LibraryFilters = {
  search: string; // kitap adi veya yazar; bos metin = arama yok
  favoritesOnly: boolean;
  sort: SortKey;
};

// Arsivdeki kitaplar gelmez (backend varsayilani).
export function libraryPath(statuses: ReadingStatus[], filters: LibraryFilters, page: number): string {
  const sort = sortOptions.find((option) => option.key === filters.sort) ?? sortOptions[0];
  const params = [
    ...statuses.map((status) => `status=${status}`),
    `sortBy=${sort.sortBy}`,
    `sortDir=${sort.sortDir}`,
    `page=${page}`,
    `pageSize=${LIBRARY_PAGE_SIZE}`,
  ];

  const search = filters.search.trim();
  if (search !== '') params.push(`search=${encodeURIComponent(search)}`);
  if (filters.favoritesOnly) params.push('isFavorite=true');

  return `/api/Library?${params.join('&')}`;
}

// Kitapliktaki kapaksiz kitaplara Google Books / Open Library'de (ayni eserin baska baskilari dahil) kapak arar.
// Bir cagrida en fazla 10 kitap; bulunamayan kitap sunucuda 7 gun tekrar aranmaz. Bulunan kapak sayisini doner.
export const fillMissingCovers = () => api.post<{ found: number }>('/api/Library/covers/fill');

// Arsivdeki kitaplarin tamami, en son eklenen once. Sayfa sayfa hepsi cekilir.
export async function fetchArchivedBooks(): Promise<UserBookDto[]> {
  const books: UserBookDto[] = [];
  for (let page = 1; ; page++) {
    const result = await api.get<PagedResponse<UserBookDto>>(
      `/api/Library?archived=true&sortBy=AddedAt&sortDir=Desc&page=${page}&pageSize=${LIBRARY_PAGE_SIZE}`,
    );
    books.push(...result.items);
    if (result.items.length === 0 || books.length >= result.totalCount) return books;
  }
}

export const fetchLibraryPage =(statuses: ReadingStatus[], filters: LibraryFilters, page: number) =>
  api.get<PagedResponse<UserBookDto>>(libraryPath(statuses, filters, page));
