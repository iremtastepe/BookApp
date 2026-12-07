using System.Net;
using System.Net.Http.Json;
using System.Text;
using BookApp.API.Services;
using BookApp.Application.DTOs.External;
using BookApp.Application.DTOs.Library;
using BookApp.Application.Exceptions;
using BookApp.Application.Helpers;
using BookApp.Application.Interfaces;
using BookApp.Application.Interfaces.ExternalServices;
using BookApp.Application.Services;
using BookApp.Domain.Entities;
using BookApp.Infrastructure.ExternalServices;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace BookApp.Tests;

// Kapaksiz kitaplara kapak bulma: ayni eserin baska baskisini tanima, aramada kapak odunc verme,
// dis kaynaklarda kapak arama, kitaplikta kapak doldurma ve kullanici fotografi dosya turu tespiti.
// Hicbir test gercek ag veya gercek veritabani kullanmaz.

public class BookMatchTests
{
    [Theory]
    [InlineData("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik", "N. G. Kabal", "HGOİ 1: Lordlar Ve Varisler", "Nagihan G. Kabal")]
    [InlineData("Hepimiz Gökyüzü Olmak Istedik / Lordlar ve Varisler", "N. G. Kabal", "Lordlar ve Varisler", "N.G. KABAL")]
    [InlineData("Anlaşma", "Elle Kennedy", "Anlasma", "Elle Kennedy")]
    [InlineData("Kürk Mantolu Madonna", "Sabahattin Ali", "KÜRK MANTOLU MADONNA (Ciltli)", "Sabahattin Ali, Editör Adı")]
    [InlineData("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik Yesil Sömiz", "N. G. Kabal", "HGOİ 1: Lordlar Ve Varisler", "Nagihan G. Kabal")]
    [InlineData("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik Yesil Sömiz", "N. G. Kabal", "Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik Beyaz Sömiz", "N. G. Kabal")]
    public void SameWork_IsRecognised(string titleA, string authorA, string titleB, string authorB)
    {
        Assert.True(BookMatch.IsSameWork(titleA, authorA, titleB, authorB));
    }

    [Theory]
    [InlineData("Anlaşma", "Elle Kennedy", "Anlaşma", "Jodi Picoult")]          // ayni baslik, baska yazar
    [InlineData("Lordlar ve Varisler", "N. G. Kabal", "Gecenin Hikayesi - Dora", "N. G. Kabal")] // ayni yazar, baska kitap
    [InlineData("Anlaşma", "Bilinmeyen Yazar", "Anlaşma", "Bilinmeyen Yazar")]  // yazar bilinmiyor: emin degiliz
    [InlineData("Cilt 1", "Ali Veli", "Cilt 1 - Baska Bir Kitap", "Ali Veli")] // kisa parca tek basina yetmez
    // Ayni seri, farkli kitap: ortak parca seri adi.
    [InlineData("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik", "N. G. Kabal", "Hepimiz Gökyüzü Olmak Istedik - Krallar ve Soytarilari Ciltli", "N. G. Kabal")]
    [InlineData("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik", "N. G. Kabal", "HGOİ 2: Krallar Ve Soytarıları", "Nagihan G. Kabal")]
    public void DifferentWork_IsNotMatched(string titleA, string authorA, string titleB, string authorB)
    {
        Assert.False(BookMatch.IsSameWork(titleA, authorA, titleB, authorB));
    }

    [Fact]
    public void MainTitle_PicksLongestMeaningfulPart()
    {
        Assert.Equal("Hepimiz Gökyüzü Olmak İstedik", BookMatch.MainTitle("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik"));
        Assert.Equal("Anlaşma", BookMatch.MainTitle("Anlaşma"));
    }

    [Fact]
    public void SurnameText_KeepsOriginalSpelling()
    {
        Assert.Equal("Kabal", BookMatch.SurnameText("N. G. Kabal"));
        Assert.Null(BookMatch.SurnameText("Bilinmeyen Yazar"));
    }
}

public class SearchCoverBorrowingTests
{
    private const string IsbnA = "9786254487224";

    [Fact]
    public async Task ResultWithoutCover_BorrowsCoverOfAnotherEditionOfSameWork()
    {
        var provider = new FakeProvider(
            new ExternalBookDto { Title = "Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik", Author = "N. G. Kabal", Isbn = IsbnA },
            // ISBN'i olmadigi icin listeye girmez ama kapagi odunc verilebilir.
            new ExternalBookDto { Title = "HGOİ 1: Lordlar Ve Varisler", Author = "Nagihan G. Kabal", Isbn = null, CoverImageUrl = "https://example.com/hgoi.jpg" },
            new ExternalBookDto { Title = "Varislerin Oyunu", Author = "Adora Yağmur", Isbn = "9786256372924", CoverImageUrl = "https://example.com/other.jpg" });

        var response = await new BookSearchService(new FakeBookRepository(), [provider]).SearchAsync("lordlar ve varisler");

        var lordlar = Assert.Single(response.Items, item => item.Isbn == IsbnA);
        Assert.Equal("https://example.com/hgoi.jpg", lordlar.CoverImageUrl);
    }

    [Fact]
    public async Task UnrelatedBooksDoNotShareCovers()
    {
        var provider = new FakeProvider(
            new ExternalBookDto { Title = "Anlaşma", Author = "Elle Kennedy", Isbn = "9786258387261" },
            new ExternalBookDto { Title = "Anlaşma", Author = "Jodi Picoult", Isbn = "9786055016715", CoverImageUrl = "https://example.com/picoult.jpg" });

        var response = await new BookSearchService(new FakeBookRepository(), [provider]).SearchAsync("anlaşma");

        var kennedy = Assert.Single(response.Items, item => item.Author == "Elle Kennedy");
        Assert.NotEqual("https://example.com/picoult.jpg", kennedy.CoverImageUrl);
    }

    [Fact]
    public async Task ResultWithoutCover_UsesSameIsbnCover_ElseOpenLibraryIsbnAddress()
    {
        var provider = new FakeProvider(
            new ExternalBookDto { Title = "Kocamin Karisi", Author = "Jane Corry", Isbn = "9786053113300" },
            new ExternalBookDto { Title = "Kocamın Karısı", Author = "Jane Corry", Isbn = "9786053113300", CoverImageUrl = "https://example.com/ol.jpg" },
            new ExternalBookDto { Title = "Kapaksiz", Author = "Kimse", Isbn = "9780306406157" });

        var response = await new BookSearchService(new FakeBookRepository(), [provider]).SearchAsync("kocamın karısı");

        Assert.Equal("https://example.com/ol.jpg", Assert.Single(response.Items, i => i.Isbn == "9786053113300").CoverImageUrl);
        Assert.Equal(
            "https://covers.openlibrary.org/b/isbn/9780306406157-M.jpg?default=false",
            Assert.Single(response.Items, i => i.Isbn == "9780306406157").CoverImageUrl);
    }
}

public class BookCoverFinderTests
{
    private static BookCoverFinder Create(RoutingHandler handler) => new(
        new FakeHttpClientFactory(handler),
        new ConfigurationBuilder().Build(),
        NullLogger<BookCoverFinder>.Instance);

    [Fact]
    public async Task OpenLibraryIsbnCover_IsUsedFirst()
    {
        var handler = new RoutingHandler(request =>
            request.RequestUri!.Host == "covers.openlibrary.org" ? new HttpResponseMessage(HttpStatusCode.OK) : null);

        var cover = await Create(handler).FindCoverAsync("Anlaşma", "Elle Kennedy", "9786055016715");

        Assert.Equal("https://covers.openlibrary.org/b/isbn/9786055016715-L.jpg", cover);
        Assert.Equal(HttpMethod.Head, handler.Requests[0].Method);
    }

    [Fact]
    public async Task GoogleEditionOfSameWork_IsUsed_WhenIsbnHasNoCover()
    {
        const string google = """
            { "items": [
              { "volumeInfo": { "title": "Gecenin Hikayesi - Dora", "authors": ["N. G. Kabal"],
                                "imageLinks": { "thumbnail": "http://books.google.com/wrong" } } },
              { "volumeInfo": { "title": "HGOİ 1: Lordlar Ve Varisler", "authors": ["Nagihan G. Kabal"],
                                "imageLinks": { "thumbnail": "http://books.google.com/right" } } }
            ] }
            """;
        var handler = new RoutingHandler(request => request.RequestUri!.Host switch
        {
            "covers.openlibrary.org" => new HttpResponseMessage(HttpStatusCode.NotFound),
            "www.googleapis.com" => JsonResponse(google),
            _ => null
        });

        var cover = await Create(handler).FindCoverAsync("Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik", "N. G. Kabal", "9786254487224");

        Assert.Equal("https://books.google.com/right", cover);
        var googleQuery = Uri.UnescapeDataString(handler.Requests.Single(r => r.RequestUri!.Host == "www.googleapis.com").RequestUri!.Query);
        Assert.Contains("inauthor:Kabal", googleQuery);
    }

    [Fact]
    public async Task PlainSurnameQuery_IsTried_WhenInauthorQueriesMissTheCoveredEdition()
    {
        const string covered = """
            { "items": [ { "volumeInfo": { "title": "HGOİ 1: Lordlar Ve Varisler", "authors": ["Nagihan G. Kabal"],
                                           "imageLinks": { "thumbnail": "http://books.google.com/right" } } } ] }
            """;
        var handler = new RoutingHandler(request =>
        {
            var query = Uri.UnescapeDataString(request.RequestUri!.Query);
            return request.RequestUri.Host switch
            {
                "www.googleapis.com" when !query.Contains("inauthor:") => JsonResponse(covered),
                "www.googleapis.com" => JsonResponse("{}"),
                "covers.openlibrary.org" => new HttpResponseMessage(HttpStatusCode.NotFound),
                "openlibrary.org" => JsonResponse("{}"),
                _ => null
            };
        });

        var cover = await Create(handler).FindCoverAsync(
            "Lordlar ve Varisler - Hepimiz Gökyüzü Olmak Istedik Yesil Sömiz", "N. G. Kabal", "9786254486357");

        Assert.Equal("https://books.google.com/right", cover);
    }

    [Fact]
    public async Task OpenLibraryCoverOfAnotherEditionIsbn_IsUsed_WhenGoogleEditionsHaveNoCover()
    {
        const string google = """
            { "items": [
              { "volumeInfo": { "title": "Anlasma", "authors": ["Elle Kennedy"],
                                "industryIdentifiers": [ { "type": "ISBN_13", "identifier": "9786055016715" } ] } }
            ] }
            """;
        var handler = new RoutingHandler(request => request.RequestUri!.Host switch
        {
            "covers.openlibrary.org" when request.RequestUri.AbsolutePath.Contains("9786055016715") => new HttpResponseMessage(HttpStatusCode.OK),
            "www.googleapis.com" => JsonResponse(google),
            _ => null
        });

        var cover = await Create(handler).FindCoverAsync("Anlaşma", "Elle Kennedy", "9786258387261");

        Assert.Equal("https://covers.openlibrary.org/b/isbn/9786055016715-L.jpg", cover);
    }

    [Fact]
    public async Task OpenLibraryEdition_IsUsed_WhenGoogleHasNone()
    {
        var handler = new RoutingHandler(request => request.RequestUri!.AbsolutePath switch
        {
            "/volumes" or "/books/v1/volumes" => JsonResponse("""{ "totalItems": 0 }"""),
            "/search.json" => JsonResponse("""{ "docs": [ { "title": "Anlasma", "author_name": ["Elle Kennedy"], "cover_i": 123 } ] }"""),
            _ => new HttpResponseMessage(HttpStatusCode.NotFound)
        });

        var cover = await Create(handler).FindCoverAsync("Anlaşma", "Elle Kennedy", "9786258387261");

        Assert.Equal("https://covers.openlibrary.org/b/id/123-L.jpg", cover);
    }

    [Fact]
    public async Task VerifyCover_AcceptsOnlyKnownCoverHosts_AndChecksOpenLibrary()
    {
        var handler = new RoutingHandler(request =>
            request.RequestUri!.AbsolutePath.Contains("1111") ? new HttpResponseMessage(HttpStatusCode.OK) : null);
        var finder = Create(handler);

        Assert.Equal("https://covers.openlibrary.org/b/isbn/1111-M.jpg",
            await finder.VerifyCoverAsync("https://covers.openlibrary.org/b/isbn/1111-M.jpg?default=false"));
        Assert.Null(await finder.VerifyCoverAsync("https://covers.openlibrary.org/b/isbn/2222-M.jpg?default=false")); // kapak yok
        Assert.Equal("https://books.google.com/books/content?id=x&img=1",
            await finder.VerifyCoverAsync("https://books.google.com/books/content?id=x&img=1&edge=curl"));
        Assert.Null(await finder.VerifyCoverAsync("https://evil.example.com/kapak.jpg"));
        Assert.Null(await finder.VerifyCoverAsync("http://books.google.com/books/content?id=x"));
        Assert.Null(await finder.VerifyCoverAsync("javascript:alert(1)"));
    }

    [Fact]
    public async Task NetworkError_ReturnsNull()
    {
        var handler = new RoutingHandler(_ => throw new HttpRequestException("ag yok"));

        Assert.Null(await Create(handler).FindCoverAsync("Anlaşma", "Elle Kennedy", "9786258387261"));
    }

    private static HttpResponseMessage JsonResponse(string json) => new(HttpStatusCode.OK)
    {
        Content = new StringContent(json, Encoding.UTF8, "application/json")
    };
}

public class BookCoverServiceTests
{
    private static readonly DateTime Now = new(2026, 12, 7, 12, 0, 0, DateTimeKind.Utc);

    private static UserBook Entry(int id, Book book, string? customCover = null) => new()
    {
        Id = id,
        UserId = 1,
        BookId = book.Id,
        Book = book,
        CustomCoverUrl = customCover
    };

    [Fact]
    public async Task Fill_SetsFoundCovers_AndRemembersMisses()
    {
        var found = new Book { Id = 1, Title = "Lordlar ve Varisler", Author = "N. G. Kabal" };
        var missing = new Book { Id = 2, Title = "Bilinmez", Author = "Kimse" };
        var withCover = new Book { Id = 3, Title = "Var", Author = "Biri", CoverImageUrl = "https://x/var.jpg" };
        var repo = new FakeUserBookRepository(Entry(1, found), Entry(2, missing), Entry(3, withCover));
        var finder = new FakeCoverFinder(book => book == "Lordlar ve Varisler" ? "https://x/lordlar.jpg" : null);

        var count = await new BookCoverService(repo, new FakeBookRepository(), finder, () => Now).FillMissingCoversAsync(1);

        Assert.Equal(1, count);
        Assert.Equal("https://x/lordlar.jpg", found.CoverImageUrl);
        Assert.Null(missing.CoverImageUrl);
        Assert.Equal(Now, missing.CoverSearchedAt);
        Assert.Equal(["Lordlar ve Varisler", "Bilinmez"], finder.Searched);
    }

    [Fact]
    public async Task Fill_SkipsRecentlySearchedBooks_AndBooksWithUserPhoto()
    {
        var recent = new Book { Id = 1, Title = "Yeni arandi", Author = "A", CoverSearchedAt = Now.AddDays(-1) };
        var old = new Book { Id = 2, Title = "Eskiden arandi", Author = "B", CoverSearchedAt = Now.AddDays(-8) };
        var photo = new Book { Id = 3, Title = "Fotografli", Author = "C" };
        var repo = new FakeUserBookRepository(Entry(1, recent), Entry(2, old), Entry(3, photo, "/covers/a.jpg"));
        var finder = new FakeCoverFinder(_ => null);

        await new BookCoverService(repo, new FakeBookRepository(), finder, () => Now).FillMissingCoversAsync(1);

        Assert.Equal(["Eskiden arandi"], finder.Searched);
    }

    [Fact]
    public async Task Fill_SearchesAtMostTheLimit()
    {
        var entries = Enumerable.Range(1, BookCoverService.FillLimit + 5)
            .Select(i => Entry(i, new Book { Id = i, Title = $"Kitap {i}", Author = "Yazar" }))
            .ToArray();
        var finder = new FakeCoverFinder(_ => null);

        await new BookCoverService(new FakeUserBookRepository(entries), new FakeBookRepository(), finder, () => Now).FillMissingCoversAsync(1);

        Assert.Equal(BookCoverService.FillLimit, finder.Searched.Count);
    }

    [Fact]
    public async Task SetCustomCover_ReplacesPhoto_AndReturnsPrevious()
    {
        var book = new Book { Id = 1, Title = "Anlaşma", Author = "Elle Kennedy", CoverImageUrl = "https://x/katalog.jpg" };
        var entry = Entry(5, book, "/covers/eski.jpg");
        var service = new BookCoverService(new FakeUserBookRepository(entry), new FakeBookRepository(), new FakeCoverFinder(_ => null));

        var (dto, previous) = await service.SetCustomCoverAsync(1, 5, "/covers/yeni.jpg");

        Assert.Equal("/covers/eski.jpg", previous);
        Assert.Equal("/covers/yeni.jpg", dto.CoverImageUrl);
        Assert.True(dto.HasCustomCover);
        Assert.Equal("https://x/katalog.jpg", book.CoverImageUrl); // ortak katalog degismez

        var (removed, _) = await service.SetCustomCoverAsync(1, 5, null);
        Assert.Equal("https://x/katalog.jpg", removed.CoverImageUrl);
        Assert.False(removed.HasCustomCover);
    }

    [Fact]
    public async Task SetCustomCover_RejectsArchivedAndForeignBooks()
    {
        var archived = Entry(5, new Book { Id = 1, Title = "A", Author = "B" });
        archived.ArchivedAt = Now;
        var service = new BookCoverService(new FakeUserBookRepository(archived), new FakeBookRepository(), new FakeCoverFinder(_ => null));

        await Assert.ThrowsAsync<ArchivedUserBookException>(() => service.SetCustomCoverAsync(1, 5, "/covers/a.jpg"));
        await Assert.ThrowsAsync<KeyNotFoundException>(() => service.SetCustomCoverAsync(2, 5, "/covers/a.jpg"));
    }
}

public class CoverHintTests
{
    private sealed class Lookup(ExternalBookDto? result) : IBookLookupService
    {
        public Task<ExternalBookDto?> SearchByIsbnAsync(string isbn) => Task.FromResult(result);
    }

    private const string Isbn = "9786254486357";

    [Fact]
    public async Task NewBookWithoutCover_UsesVerifiedHint_ButNotUnverifiedOne()
    {
        var repo = new FakeBookRepository();
        var lookup = new Lookup(new ExternalBookDto { Title = "Lordlar ve Varisler", Author = "N. G. Kabal" });
        var service = new BookService(repo, lookup, new FakeCoverFinder(_ => null));

        var added = await service.FindOrFetchByIsbnAsync(1, Isbn, "https://ok/kapak.jpg");
        Assert.Equal("https://ok/kapak.jpg", added.CoverImageUrl);

        var other = new BookService(new FakeBookRepository(), lookup, new FakeCoverFinder(_ => null));
        Assert.Null((await other.FindOrFetchByIsbnAsync(1, Isbn, "https://evil/kapak.jpg")).CoverImageUrl);
    }

    [Fact]
    public async Task ExistingBook_GetsHintOnlyWhenItHasNoCover()
    {
        var repo = new FakeBookRepository();
        repo.Books.Add(new Book { Id = 1, Title = "A", Author = "B", Isbn = Isbn, CoverSearchedAt = DateTime.UtcNow });
        repo.Books.Add(new Book { Id = 2, Title = "C", Author = "D", Isbn = "9780306406157", CoverImageUrl = "https://x/var.jpg" });
        var service = new BookService(repo, new Lookup(null), new FakeCoverFinder(_ => null));

        Assert.Equal("https://ok/yeni.jpg", (await service.FindOrFetchByIsbnAsync(1, Isbn, "https://ok/yeni.jpg")).CoverImageUrl);
        Assert.Null(repo.Books[0].CoverSearchedAt);
        Assert.Equal("https://x/var.jpg", (await service.FindOrFetchByIsbnAsync(1, "9780306406157", "https://ok/yeni.jpg")).CoverImageUrl);
    }
}

public class CoverImageStorageTests
{
    [Fact]
    public void DetectExtension_UsesFileContent()
    {
        Assert.Equal(".jpg", CoverImageStorage.DetectExtension([0xFF, 0xD8, 0xFF, 0xE0, 0x00]));
        Assert.Equal(".png", CoverImageStorage.DetectExtension([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00]));
        Assert.Equal(".webp", CoverImageStorage.DetectExtension("RIFF\0\0\0\0WEBPVP8 "u8));
        Assert.Null(CoverImageStorage.DetectExtension("<html>kapak.jpg</html>"u8));
        Assert.Null(CoverImageStorage.DetectExtension([]));
    }
}

// --- Test yardimcilari ---

internal sealed class RoutingHandler : HttpMessageHandler
{
    private readonly Func<HttpRequestMessage, HttpResponseMessage?> _route;

    public RoutingHandler(Func<HttpRequestMessage, HttpResponseMessage?> route)
    {
        _route = route;
    }

    public List<HttpRequestMessage> Requests { get; } = new();

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        Requests.Add(request);
        return Task.FromResult(_route(request) ?? new HttpResponseMessage(HttpStatusCode.NotFound));
    }
}

internal sealed class FakeCoverFinder : IBookCoverFinder
{
    private readonly Func<string, string?> _coverForTitle;

    public FakeCoverFinder(Func<string, string?> coverForTitle)
    {
        _coverForTitle = coverForTitle;
    }

    public List<string> Searched { get; } = new();

    public Task<string?> FindCoverAsync(string title, string author, string? isbn, CancellationToken cancellationToken = default)
    {
        Searched.Add(title);
        return Task.FromResult(_coverForTitle(title));
    }

    // Testlerde "https://ok/..." ile baslayan oneriler gecerli sayilir.
    public Task<string?> VerifyCoverAsync(string url, CancellationToken cancellationToken = default) =>
        Task.FromResult(url.StartsWith("https://ok/", StringComparison.Ordinal) ? url : null);
}

internal sealed class FakeUserBookRepository : IUserBookRepository
{
    private readonly List<UserBook> _items;

    public FakeUserBookRepository(params UserBook[] items)
    {
        _items = items.ToList();
    }

    public Task<List<UserBook>> GetAllByUserIdAsync(int userId) =>
        Task.FromResult(_items.Where(ub => ub.UserId == userId).ToList());

    public Task<UserBook?> GetByIdWithBookAsync(int id, int userId) =>
        Task.FromResult(_items.FirstOrDefault(ub => ub.Id == id && ub.UserId == userId));

    public Task UpdateAsync(UserBook userBook) => Task.CompletedTask;

    public Task<bool> ExistsAsync(int userId, int bookId) => throw new NotSupportedException();
    public Task<UserBook> AddAsync(UserBook userBook) => throw new NotSupportedException();
    public Task<(List<UserBook> Items, int TotalCount)> GetPagedByUserIdAsync(int userId, LibraryQuery query) => throw new NotSupportedException();
    public Task<int> GetReadBooksCountByYearAsync(int userId, int year) => throw new NotSupportedException();
    public Task<int> GetTotalReadBooksCountAsync(int userId) => throw new NotSupportedException();
    public Task<(List<UserBook> Items, int TotalCount)> GetMonthlyReadBooksPagedAsync(int userId, int year, int month, int page, int pageSize) =>
        throw new NotSupportedException();
}

public class CoverUploadEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private static readonly byte[] TinyJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0xFF, 0xD9];

    private readonly CustomWebApplicationFactory _factory;

    public CoverUploadEndpointTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> LoginAsync(string email)
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<Microsoft.AspNetCore.Identity.UserManager<User>>();
            if (await users.FindByEmailAsync(email) is null)
            {
                await users.CreateAsync(new User { UserName = email.Split('@')[0], Email = email }, "Password123!");
            }
        }

        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new BookApp.Application.DTOs.Auth.LoginRequest { Email = email, Password = "Password123!" });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<BookApp.Application.DTOs.Auth.AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth!.Token);
        return client;
    }

    private static MultipartFormDataContent Photo(byte[] bytes, string type = "image/jpeg")
    {
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new System.Net.Http.Headers.MediaTypeHeaderValue(type);
        return new MultipartFormDataContent { { file, "file", "kapak.jpg" } };
    }

    [Fact]
    public async Task UploadServeAndRemove_UserCoverPhoto()
    {
        var client = await LoginAsync("cover_owner@test.com");
        var book = await (await client.PostAsJsonAsync("/api/books", new BookApp.Application.DTOs.Books.CreateBookRequest { Title = "Kapaksız Kitap", Author = "Yazar" }))
            .Content.ReadFromJsonAsync<BookApp.Application.DTOs.Books.BookResponse>();
        var entry = await (await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id }))
            .Content.ReadFromJsonAsync<UserBookDto>();

        // Resim olmayan dosya reddedilir (uzanti / bildirilen tur degil icerik kontrol edilir).
        var notImage = await client.PutAsync($"/api/library/{entry!.Id}/cover", Photo("<html></html>"u8.ToArray()));
        Assert.Equal(HttpStatusCode.BadRequest, notImage.StatusCode);

        // Baska kullanici bu kayda fotograf yukleyemez.
        var stranger = await LoginAsync("cover_stranger@test.com");
        var foreign = await stranger.PutAsync($"/api/library/{entry.Id}/cover", Photo(TinyJpeg));
        Assert.Equal(HttpStatusCode.NotFound, foreign.StatusCode);

        var upload = await client.PutAsync($"/api/library/{entry.Id}/cover", Photo(TinyJpeg));
        Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
        var withPhoto = await upload.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.True(withPhoto!.HasCustomCover);
        Assert.Matches(@"^/covers/[0-9a-f]{32}\.jpg$", withPhoto.CoverImageUrl);

        var served = await client.GetAsync(withPhoto.CoverImageUrl);
        Assert.Equal(HttpStatusCode.OK, served.StatusCode);
        Assert.Equal(TinyJpeg, await served.Content.ReadAsByteArrayAsync());

        var removed = await (await client.DeleteAsync($"/api/library/{entry.Id}/cover")).Content.ReadFromJsonAsync<UserBookDto>();
        Assert.False(removed!.HasCustomCover);
        Assert.Null(removed.CoverImageUrl);
        Assert.Equal(HttpStatusCode.NotFound, (await client.GetAsync(withPhoto.CoverImageUrl)).StatusCode);
    }

    // Uygulama (expo/fetch) parcayi elle kurar: dosya turu basligi olmayabilir, dosya adi URL kodludur.
    [Fact]
    public async Task Upload_AcceptsPartWithoutContentType_AsExpoFetchSendsIt()
    {
        var client = await LoginAsync("cover_expo@test.com");
        var book = await (await client.PostAsJsonAsync("/api/books", new BookApp.Application.DTOs.Books.CreateBookRequest { Title = "Expo Kitabı", Author = "Yazar" }))
            .Content.ReadFromJsonAsync<BookApp.Application.DTOs.Books.BookResponse>();
        var entry = await (await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id }))
            .Content.ReadFromJsonAsync<UserBookDto>();

        const string boundary = "expo-boundary-123";
        var head = System.Text.Encoding.ASCII.GetBytes(
            $"--{boundary}\r\ncontent-disposition: form-data; name=\"file\"; filename=\"ImageManipulator%2Fab12.jpg\"\r\n\r\n");
        var tail = System.Text.Encoding.ASCII.GetBytes($"\r\n--{boundary}--\r\n");
        var body = new ByteArrayContent([.. head, .. TinyJpeg, .. tail]);
        body.Headers.ContentType = System.Net.Http.Headers.MediaTypeHeaderValue.Parse($"multipart/form-data; boundary={boundary}");

        var upload = await client.PutAsync($"/api/library/{entry!.Id}/cover", body);

        Assert.Equal(HttpStatusCode.OK, upload.StatusCode);
        Assert.True((await upload.Content.ReadFromJsonAsync<UserBookDto>())!.HasCustomCover);
    }
}
