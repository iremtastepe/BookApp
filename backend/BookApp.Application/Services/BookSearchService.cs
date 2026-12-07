using BookApp.Application.DTOs.Books;
using BookApp.Application.Exceptions;
using BookApp.Application.Helpers;
using BookApp.Application.Interfaces;
using BookApp.Application.Interfaces.ExternalServices;

namespace BookApp.Application.Services;

public class BookSearchService : IBookSearchService
{
    public const int MinQueryLength = 2;
    public const int MaxQueryLength = 100;

    // Kendi katalogumuzdan en fazla bu kadar sonuc alinir (basliga gore alfabetik).
    private const int LocalLimit = 10;

    // Her dis kaynaktan istenen sonuc sayisi.
    private const int ExternalFetchLimit = 20;

    // Toplam dondurulen en fazla sonuc.
    private const int MaxResults = 20;

    // Ilk kaynak (Google Books) bu kadar yeni sonuc verdiyse sonraki kaynaklara (Open Library) gidilmez.
    private const int EnoughExternalResults = 10;

    private readonly IBookRepository _bookRepository;
    private readonly IReadOnlyList<IExternalBookSearchProvider> _providers;

    public BookSearchService(
        IBookRepository bookRepository,
        IEnumerable<IExternalBookSearchProvider> providers)
    {
        _bookRepository = bookRepository;
        _providers = providers.ToList();
    }

    public async Task<BookSearchResponse> SearchAsync(string? query, CancellationToken cancellationToken = default)
    {
        var text = query?.Trim();

        if (string.IsNullOrEmpty(text) || text.Length < MinQueryLength)
        {
            throw new ArgumentException($"Arama metni en az {MinQueryLength} karakter olmalıdır.");
        }

        if (text.Length > MaxQueryLength)
        {
            throw new ArgumentException($"Arama metni en fazla {MaxQueryLength} karakter olabilir.");
        }

        var results = new List<BookSearchResultDto>();
        var seenIsbns = new HashSet<string>();

        // 1) Kendi katalogumuz: dis servis cagrisi gerektirmez, her zaman once gelir.
        var (localBooks, _) = await _bookRepository.GetPagedAsync(text, 1, LocalLimit);

        foreach (var book in localBooks)
        {
            // ISBN'siz kayitlar (manuel eklenmis olabilir) bu listede gosterilmez.
            if (string.IsNullOrWhiteSpace(book.Isbn) || !seenIsbns.Add(book.Isbn))
            {
                continue;
            }

            results.Add(new BookSearchResultDto
            {
                Isbn = book.Isbn,
                Title = book.Title,
                Author = book.Author,
                CoverImageUrl = book.CoverImageUrl,
                PublishedYear = book.PublishedYear,
                PageCount = book.PageCount,
                Genre = book.Genre,
                InCatalog = true,
                BookId = book.Id
            });
        }

        // 2) Dis kaynaklar, sirayla (Google Books, sonra Open Library). Biri hata verirse digerine devam edilir.
        var anySucceeded = false;
        var newExternalCount = 0;
        // Listeye girsin girmesin, kapagi olan tum dis sonuclar: kapaksiz baskilara kapak odunc vermek icin.
        var coverPool = new List<(string Title, string Author, string? Isbn, string Cover)>();

        foreach (var provider in _providers)
        {
            if (newExternalCount >= EnoughExternalResults)
            {
                break;
            }

            try
            {
                var found = await provider.SearchAsync(text, ExternalFetchLimit, cancellationToken);
                anySucceeded = true;

                foreach (var external in found)
                {
                    if (!string.IsNullOrWhiteSpace(external.CoverImageUrl))
                    {
                        coverPool.Add((external.Title, external.Author, TryNormalizeIsbn(external.Isbn), external.CoverImageUrl));
                    }

                    if (results.Count >= MaxResults)
                    {
                        break;
                    }

                    // ISBN-10 -> ISBN-13 cevrilir; ISBN'i olmayan veya gecersiz olan sonuclar atilir.
                    var isbn = TryNormalizeIsbn(external.Isbn);
                    if (isbn is null || !seenIsbns.Add(isbn))
                    {
                        continue;
                    }

                    results.Add(new BookSearchResultDto
                    {
                        Isbn = isbn,
                        Title = external.Title,
                        Author = external.Author,
                        CoverImageUrl = external.CoverImageUrl,
                        PublishedYear = external.PublishedYear,
                        PageCount = external.PageCount,
                        Genre = external.Genre,
                        InCatalog = false
                    });
                    newExternalCount++;
                }
            }
            catch (ExternalServiceUnavailableException)
            {
                // Bu kaynak yanit vermedi; sonrakini dene.
            }
        }

        BorrowCovers(results, coverPool);

        // Dis kaynak tanimli ama hicbiri yanit vermediyse kullanici bunu bilmeli.
        var externalUnavailable = _providers.Count > 0 && !anySucceeded;

        if (externalUnavailable && results.Count == 0)
        {
            // Katalogda da sonuc yok: "bulunamadi" demek yaniltici olur, servis sorunu bildirilir.
            throw new ExternalServiceUnavailableException(
                "Kitap servisleri",
                "Kitap servislerine ulaşılamadı.");
        }

        return new BookSearchResponse
        {
            Items = results,
            ExternalUnavailable = externalUnavailable
        };
    }

    // Kapagi olmayan sonuca, ayni eserin kapakli baska bir baskisinin kapagi verilir
    // (orn. "Lordlar ve Varisler"in yedi baskisindan yalnizca birinin kapagi var).
    // Hala kapagi yoksa Open Library'nin ISBN kapak adresi verilir: kapak yoksa adres 404 doner ve uygulama
    // yer tutucuyu gosterir (ek sunucu istegi yok). Kitap eklenirken bu adres dogrulanmadan saklanmaz.
    private static void BorrowCovers(
        List<BookSearchResultDto> results,
        List<(string Title, string Author, string? Isbn, string Cover)> coverPool)
    {
        foreach (var result in results.Where(r => string.IsNullOrWhiteSpace(r.CoverImageUrl)))
        {
            var match = coverPool.FirstOrDefault(candidate => candidate.Isbn == result.Isbn);
            if (match.Cover is null)
            {
                match = coverPool.FirstOrDefault(candidate =>
                    BookMatch.IsSameWork(result.Title, result.Author, candidate.Title, candidate.Author));
            }

            result.CoverImageUrl = match.Cover ?? OpenLibraryIsbnCover(result.Isbn);
        }
    }

    public static string OpenLibraryIsbnCover(string isbn) =>
        $"https://covers.openlibrary.org/b/isbn/{Uri.EscapeDataString(isbn)}-M.jpg?default=false";

    private static string? TryNormalizeIsbn(string? isbn)
    {
        if (string.IsNullOrWhiteSpace(isbn))
        {
            return null;
        }

        try
        {
            return IsbnHelper.Normalize(isbn);
        }
        catch (ArgumentException)
        {
            return null;
        }
    }
}
