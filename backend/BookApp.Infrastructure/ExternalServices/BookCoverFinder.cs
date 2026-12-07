using System.Text.Json;
using BookApp.Application.Helpers;
using BookApp.Application.Interfaces.ExternalServices;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging;

namespace BookApp.Infrastructure.ExternalServices;

// Kapak arama sirasi:
//   1) Open Library'de ayni ISBN'in kapagi.
//   2) Google Books'ta ayni eserin (baslik + yazar soyadi) kapakli baska bir baskisi; yoksa ayni eserin
//      Google'da kapaksiz baskilarinin ISBN'leriyle Open Library kapagi.
//   3) Open Library'de ayni eserin kapakli bir baskisi.
// Turkce baskilarin cogunun kapagi kaynaklarda yoktur; ayni eserin baska bir baskisinda cogu zaman vardir.
public class BookCoverFinder : IBookCoverFinder
{
    private const int GoogleResults = 20;
    private const int OpenLibraryResults = 10;

    // Google'da kapagi olmayan ayni eser baskilarindan en fazla bu kadarinin ISBN'i Open Library'de denenir.
    private const int MaxEditionIsbnChecks = 5;

    // Tam baslikla bulunamazsa basligin parcalariyla yapilan en fazla ek Google sorgusu.
    private const int MaxExtraGoogleQueries = 2;

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;
    private readonly ILogger<BookCoverFinder> _logger;

    public BookCoverFinder(IHttpClientFactory httpClientFactory, IConfiguration configuration, ILogger<BookCoverFinder> logger)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
        _logger = logger;
    }

    public async Task<string?> FindCoverAsync(string title, string author, string? isbn, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(title))
        {
            return null;
        }

        try
        {
            return await FromOpenLibraryIsbnAsync(isbn, cancellationToken)
                   ?? await FromGoogleEditionsAsync(title, author, cancellationToken)
                   ?? await FromOpenLibraryEditionsAsync(title, author, cancellationToken);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException or JsonException)
        {
            if (cancellationToken.IsCancellationRequested)
            {
                throw;
            }

            _logger.LogWarning(ex, "Kapak aranirken dis servis hatasi: {Title}", title);
            return null;
        }
    }

    public async Task<string?> VerifyCoverAsync(string url, CancellationToken cancellationToken = default)
    {
        if (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps || url.Length > 500)
        {
            return null;
        }

        // Google'in kapak adresleri arama sonucundaki imageLinks'ten gelir.
        if (uri.Host is "books.google.com" or "books.googleusercontent.com")
        {
            return url.Replace("&edge=curl", "");
        }

        if (uri.Host != "covers.openlibrary.org" || !uri.AbsolutePath.StartsWith("/b/", StringComparison.Ordinal))
        {
            return null;
        }

        // Saklanan adres sorgusuz; kontrol default=false ile (kapak yoksa 404).
        var clean = uri.GetLeftPart(UriPartial.Path);
        try
        {
            var client = _httpClientFactory.CreateClient("OpenLibraryClient");
            using var request = new HttpRequestMessage(HttpMethod.Head, clean + "?default=false");
            using var response = await client.SendAsync(request, cancellationToken);
            return response.IsSuccessStatusCode ? clean : null;
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException && !cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    private async Task<string?> FromOpenLibraryIsbnAsync(string? isbn, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(isbn))
        {
            return null;
        }

        // default=false: kapak yoksa bos resim yerine 404 doner.
        var url = $"https://covers.openlibrary.org/b/isbn/{Uri.EscapeDataString(isbn)}-L.jpg";
        var client = _httpClientFactory.CreateClient("OpenLibraryClient");
        using var request = new HttpRequestMessage(HttpMethod.Head, url + "?default=false");
        using var response = await client.SendAsync(request, cancellationToken);
        return response.IsSuccessStatusCode ? url : null;
    }

    private async Task<string?> FromGoogleEditionsAsync(string title, string author, CancellationToken cancellationToken)
    {
        var surname = BookMatch.SurnameText(author);
        if (surname is null)
        {
            return null;
        }

        // Once basligin tamami: intitle ile tek parca aramak adi farkli yazilmis baskilari kaciriyor ("Lordlar ve
        // Varisler - Hepimiz Gökyüzü..." / "HGOİ 1: Lordlar Ve Varisler"). Sonuc yoksa basligin parcalariyla da
        // denenir: "... Yesil Sömiz" gibi baski ekleri tam baslik aramasini bozabiliyor.
        var whole = BookMatch.Fold(title);
        var parts = BookMatch.TitleParts(title).Where(part => part != whole).Take(MaxExtraGoogleQueries).ToList();
        var authorQueries = new[] { whole }.Concat(parts).Select(text => $"{text} inauthor:{surname}");

        // inauthor bazen kapakli baskiyi getirmiyor (yazar adi "Nagihan G. Kabal" diye yazilmis "HGOİ 1: Lordlar Ve
        // Varisler"); son care olarak soyadi duz metin olarak eklenir. Eslesme yine IsSameWork ile kontrol edilir.
        var plainQueries = (parts.Count > 0 ? parts : [whole]).Select(text => $"{text} {surname}");
        var queries = authorQueries.Concat(plainQueries);

        var editionIsbns = new List<string>();
        foreach (var query in queries)
        {
            var cover = await SearchGoogleAsync(query, title, author, editionIsbns, cancellationToken);
            if (cover is not null)
            {
                return cover;
            }
        }

        foreach (var editionIsbn in editionIsbns.Take(MaxEditionIsbnChecks))
        {
            if (await FromOpenLibraryIsbnAsync(editionIsbn, cancellationToken) is { } editionCover)
            {
                return editionCover;
            }
        }

        return null;
    }

    // Tek Google sorgusu: ayni eserin kapakli baskisinin kapagini doner; kapaksiz baskilarin ISBN'lerini toplar.
    private async Task<string?> SearchGoogleAsync(
        string query, string title, string author, List<string> editionIsbns, CancellationToken cancellationToken)
    {
        var url = "https://www.googleapis.com/books/v1/volumes" +
                  $"?q={Uri.EscapeDataString(query)}&maxResults={GoogleResults}&printType=books";
        var apiKey = _configuration["ExternalApis:GoogleBooks:ApiKey"];
        if (!string.IsNullOrEmpty(apiKey))
        {
            url += $"&key={Uri.EscapeDataString(apiKey)}";
        }

        var client = _httpClientFactory.CreateClient("GoogleBooksClient");
        using var response = await client.GetAsync(url, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            return null;
        }

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        if (!document.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        foreach (var item in items.EnumerateArray())
        {
            if (!item.TryGetProperty("volumeInfo", out var info) || info.ValueKind != JsonValueKind.Object)
            {
                continue;
            }

            var cover = info.TryGetProperty("imageLinks", out var links) && links.ValueKind == JsonValueKind.Object
                ? GetString(links, "thumbnail")
                : null;
            var itemTitle = GetString(info, "title");
            var itemAuthor = info.TryGetProperty("authors", out var authors)
                             && authors.ValueKind == JsonValueKind.Array
                             && authors.GetArrayLength() > 0
                             && authors[0].ValueKind == JsonValueKind.String
                ? authors[0].GetString()
                : null;

            if (itemTitle is null || itemAuthor is null || !BookMatch.IsSameWork(title, author, itemTitle, itemAuthor))
            {
                continue;
            }

            if (cover is not null)
            {
                return cover.Replace("http://", "https://").Replace("&edge=curl", "");
            }

            if (Isbn13(info) is { } editionIsbn && !editionIsbns.Contains(editionIsbn))
            {
                editionIsbns.Add(editionIsbn);
            }
        }

        return null;
    }

    private static string? Isbn13(JsonElement info)
    {
        if (!info.TryGetProperty("industryIdentifiers", out var identifiers) || identifiers.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        return identifiers.EnumerateArray()
            .Where(identifier => GetString(identifier, "type") == "ISBN_13")
            .Select(identifier => GetString(identifier, "identifier"))
            .FirstOrDefault(value => !string.IsNullOrWhiteSpace(value));
    }

    private async Task<string?> FromOpenLibraryEditionsAsync(string title, string author, CancellationToken cancellationToken)
    {
        var surname = BookMatch.SurnameText(author);
        if (surname is null)
        {
            return null;
        }

        var url = "https://openlibrary.org/search.json" +
                  $"?title={Uri.EscapeDataString(BookMatch.MainTitle(title))}" +
                  $"&author={Uri.EscapeDataString(surname)}" +
                  $"&limit={OpenLibraryResults}&fields=title,author_name,cover_i";

        var client = _httpClientFactory.CreateClient("OpenLibraryClient");
        using var response = await client.GetAsync(url, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            return null;
        }

        using var document = JsonDocument.Parse(await response.Content.ReadAsStringAsync(cancellationToken));
        if (!document.RootElement.TryGetProperty("docs", out var docs) || docs.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        foreach (var doc in docs.EnumerateArray())
        {
            var docTitle = GetString(doc, "title");
            var docAuthor = doc.TryGetProperty("author_name", out var names)
                            && names.ValueKind == JsonValueKind.Array
                            && names.GetArrayLength() > 0
                            && names[0].ValueKind == JsonValueKind.String
                ? names[0].GetString()
                : null;

            if (doc.TryGetProperty("cover_i", out var coverId)
                && coverId.ValueKind == JsonValueKind.Number
                && coverId.TryGetInt64(out var id)
                && docTitle is not null && docAuthor is not null
                && BookMatch.IsSameWork(title, author, docTitle, docAuthor))
            {
                return $"https://covers.openlibrary.org/b/id/{id}-L.jpg";
            }
        }

        return null;
    }

    private static string? GetString(JsonElement element, string property) =>
        element.ValueKind == JsonValueKind.Object
        && element.TryGetProperty(property, out var value)
        && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
}
