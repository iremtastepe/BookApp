using System.Text.Json;
using BookApp.Application.DTOs.External;
using BookApp.Application.Exceptions;
using BookApp.Application.Helpers;
using BookApp.Application.Interfaces.ExternalServices;

namespace BookApp.Infrastructure.ExternalServices;

// Open Library'de baslik/yazar ile arama. ISBN ile tek kitap arayan OpenLibraryLookupService'ten ayridir.
public class OpenLibrarySearchService : IExternalBookSearchProvider
{
    private const string ServiceName = "Open Library";

    private readonly IHttpClientFactory _httpClientFactory;

    public OpenLibrarySearchService(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory;
    }

    public async Task<List<ExternalBookDto>> SearchAsync(
        string query,
        int maxResults,
        CancellationToken cancellationToken = default)
    {
        // fields: yanit boyutunu kucuk tutmak icin yalnizca gereken alanlar istenir.
        var requestUrl =
            "https://openlibrary.org/search.json" +
            $"?q={Uri.EscapeDataString(query)}" +
            $"&limit={Math.Clamp(maxResults, 1, 40)}" +
            "&fields=title,author_name,isbn,cover_i,first_publish_year,number_of_pages_median,subject";

        string content;
        try
        {
            var client = _httpClientFactory.CreateClient("OpenLibraryClient");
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

            if (!document.RootElement.TryGetProperty("docs", out var docs) || docs.ValueKind != JsonValueKind.Array)
            {
                return results;
            }

            foreach (var doc in docs.EnumerateArray())
            {
                var book = ParseDoc(doc);
                if (book is not null)
                {
                    results.Add(book);
                }
            }

            return results;
        }
    }

    private static ExternalBookDto? ParseDoc(JsonElement doc)
    {
        var title = GetString(doc, "title");
        if (string.IsNullOrWhiteSpace(title))
        {
            return null;
        }

        var authors = GetStrings(doc, "author_name");

        int? coverId = null;
        if (doc.TryGetProperty("cover_i", out var coverElement)
            && coverElement.ValueKind == JsonValueKind.Number
            && coverElement.TryGetInt32(out var coverValue))
        {
            coverId = coverValue;
        }

        int? year = null;
        if (doc.TryGetProperty("first_publish_year", out var yearElement)
            && yearElement.ValueKind == JsonValueKind.Number
            && yearElement.TryGetInt32(out var yearValue))
        {
            year = yearValue;
        }

        int? pageCount = null;
        if (doc.TryGetProperty("number_of_pages_median", out var pagesElement)
            && pagesElement.ValueKind == JsonValueKind.Number
            && pagesElement.TryGetInt32(out var pagesValue))
        {
            pageCount = pagesValue;
        }

        var subjects = GetStrings(doc, "subject");

        return new ExternalBookDto
        {
            Title = title.Trim(),
            Author = authors.Count > 0 ? string.Join(", ", authors) : "Bilinmeyen Yazar",
            Isbn = PickIsbn(GetStrings(doc, "isbn")),
            CoverImageUrl = coverId is null ? null : $"https://covers.openlibrary.org/b/id/{coverId}-M.jpg",
            PublishedYear = year,
            PageCount = pageCount,
            Genre = subjects.Count > 0 ? subjects[0] : null
        };
    }

    // Open Library bir kitap icin onlarca ISBN dondurebilir (farkli baskilar) ve bazilari hatali olabilir.
    // Kontrol hanesi dogru olan ilk 13 haneliyi (978/979), yoksa ilk gecerli 10 haneliyi secer.
    // Hic gecerli ISBN yoksa null doner (servis katmani bu sonucu listeden cikarir).
    private static string? PickIsbn(List<string> isbns)
    {
        return isbns.FirstOrDefault(i => i.Length == 13 && IsValidIsbn(i))
               ?? isbns.FirstOrDefault(i => i.Length == 10 && IsValidIsbn(i));
    }

    private static bool IsValidIsbn(string isbn)
    {
        try
        {
            IsbnHelper.Normalize(isbn);
            return true;
        }
        catch (ArgumentException)
        {
            return false;
        }
    }

    private static List<string> GetStrings(JsonElement element, string property)
    {
        var values = new List<string>();

        if (element.TryGetProperty(property, out var array) && array.ValueKind == JsonValueKind.Array)
        {
            foreach (var item in array.EnumerateArray())
            {
                var text = item.ValueKind == JsonValueKind.String ? item.GetString() : null;
                if (!string.IsNullOrWhiteSpace(text))
                {
                    values.Add(text);
                }
            }
        }

        return values;
    }

    private static string? GetString(JsonElement element, string property)
    {
        return element.TryGetProperty(property, out var value) && value.ValueKind == JsonValueKind.String
            ? value.GetString()
            : null;
    }
}
