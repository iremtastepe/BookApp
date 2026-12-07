using System.Text.Json;
using BookApp.Application.DTOs.External;
using BookApp.Application.Exceptions;
using BookApp.Application.Interfaces.ExternalServices;
using Microsoft.Extensions.Configuration;

namespace BookApp.Infrastructure.ExternalServices;

// Google Books'ta baslik/yazar ile arama. ISBN ile tek kitap arayan GoogleBooksLookupService'ten ayridir.
public class GoogleBooksSearchService : IExternalBookSearchProvider
{
    private const string ServiceName = "Google Books";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IConfiguration _configuration;

    public GoogleBooksSearchService(IHttpClientFactory httpClientFactory, IConfiguration configuration)
    {
        _httpClientFactory = httpClientFactory;
        _configuration = configuration;
    }

    public async Task<List<ExternalBookDto>> SearchAsync(
        string query,
        int maxResults,
        CancellationToken cancellationToken = default)
    {
        // q: Google'in genel arama metni (baslik, yazar ve diger alanlarda arar). Kullanici metni URL'ye kodlanarak eklenir.
        var requestUrl =
            "https://www.googleapis.com/books/v1/volumes" +
            $"?q={Uri.EscapeDataString(query)}" +
            $"&maxResults={Math.Clamp(maxResults, 1, 40)}" +
            "&printType=books&orderBy=relevance";

        var apiKey = _configuration["ExternalApis:GoogleBooks:ApiKey"];
        if (!string.IsNullOrEmpty(apiKey))
        {
            requestUrl += $"&key={Uri.EscapeDataString(apiKey)}";
        }

        string content;
        try
        {
            var client = _httpClientFactory.CreateClient("GoogleBooksClient");
            var response = await client.GetAsync(requestUrl, cancellationToken);

            if (!response.IsSuccessStatusCode)
            {
                throw new ExternalServiceUnavailableException(
                    ServiceName,
                    $"{ServiceName} {(int)response.StatusCode} koduyla yanıt verdi.");
            }

            content = await response.Content.ReadAsStringAsync(cancellationToken);
        }
        catch (HttpRequestException ex)
        {
            throw new ExternalServiceUnavailableException(ServiceName, $"{ServiceName} servisine ulaşılamadı.", ex);
        }
        catch (TaskCanceledException ex) when (!cancellationToken.IsCancellationRequested)
        {
            // Istemci vazgecmedi, HttpClient zaman asimina ugradi.
            throw new ExternalServiceUnavailableException(ServiceName, $"{ServiceName} zamanında yanıt vermedi.", ex);
        }

        JsonDocument document;
        try
        {
            document = JsonDocument.Parse(content);
        }
        catch (JsonException ex)
        {
            throw new ExternalServiceUnavailableException(ServiceName, $"{ServiceName} geçersiz bir yanıt döndürdü.", ex);
        }

        using (document)
        {
            var results = new List<ExternalBookDto>();

            if (!document.RootElement.TryGetProperty("items", out var items) || items.ValueKind != JsonValueKind.Array)
            {
                return results; // hic sonuc yok
            }

            foreach (var item in items.EnumerateArray())
            {
                var book = ParseVolume(item);
                if (book is not null)
                {
                    results.Add(book);
                }
            }

            return results;
        }
    }

    // Tek bir Google Books "volume" kaydini ExternalBookDto'ya cevirir. Basligi olmayan kayit atlanir.
    private static ExternalBookDto? ParseVolume(JsonElement item)
    {
        if (!item.TryGetProperty("volumeInfo", out var info) || info.ValueKind != JsonValueKind.Object)
        {
            return null;
        }

        var title = GetString(info, "title");
        if (string.IsNullOrWhiteSpace(title))
        {
            return null;
        }

        var authors = new List<string>();
        if (info.TryGetProperty("authors", out var authorsElement) && authorsElement.ValueKind == JsonValueKind.Array)
        {
            foreach (var author in authorsElement.EnumerateArray())
            {
                var name = author.ValueKind == JsonValueKind.String ? author.GetString() : null;
                if (!string.IsNullOrWhiteSpace(name))
                {
                    authors.Add(name);
                }
            }
        }

        // Kapak: Google bazen http dondurur; https'e cevrilir.
        string? cover = null;
        if (info.TryGetProperty("imageLinks", out var imageLinks) && imageLinks.ValueKind == JsonValueKind.Object)
        {
            cover = GetString(imageLinks, "thumbnail")?.Replace("http://", "https://").Replace("&edge=curl", "");
        }

        int? year = null;
        var published = GetString(info, "publishedDate");
        if (published is { Length: >= 4 } && int.TryParse(published.AsSpan(0, 4), out var parsedYear))
        {
            year = parsedYear;
        }

        int? pageCount = null;
        if (info.TryGetProperty("pageCount", out var pages) && pages.ValueKind == JsonValueKind.Number && pages.TryGetInt32(out var pageValue))
        {
            pageCount = pageValue;
        }

        string? genre = null;
        if (info.TryGetProperty("categories", out var categories)
            && categories.ValueKind == JsonValueKind.Array
            && categories.GetArrayLength() > 0
            && categories[0].ValueKind == JsonValueKind.String)
        {
            genre = categories[0].GetString();
        }

        return new ExternalBookDto
        {
            Title = title.Trim(),
            Author = authors.Count > 0 ? string.Join(", ", authors) : "Bilinmeyen Yazar",
            Isbn = ReadIsbn(info),
            CoverImageUrl = cover,
            PublishedYear = year,
            PageCount = pageCount,
            Genre = genre
        };
    }

    // industryIdentifiers icinden ISBN_13'u, yoksa ISBN_10'u secer. Hicbiri yoksa null.
    private static string? ReadIsbn(JsonElement info)
    {
        if (!info.TryGetProperty("industryIdentifiers", out var identifiers) || identifiers.ValueKind != JsonValueKind.Array)
        {
            return null;
        }

        string? isbn10 = null;

        foreach (var identifier in identifiers.EnumerateArray())
        {
            var type = GetString(identifier, "type");
            var value = GetString(identifier, "identifier");

            if (string.IsNullOrWhiteSpace(value))
            {
                continue;
            }

            if (type == "ISBN_13")
            {
                return value;
            }

            if (type == "ISBN_10")
            {
                isbn10 ??= value;
            }
        }

        return isbn10;
    }

    private static string? GetString(JsonElement element, string property)
    {
        return element.ValueKind == JsonValueKind.Object
               && element.TryGetProperty(property, out var value)
               && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }
}
