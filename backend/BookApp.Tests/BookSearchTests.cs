using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.External;
using BookApp.Application.Exceptions;
using BookApp.Application.Interfaces;
using BookApp.Application.Interfaces.ExternalServices;
using BookApp.Application.Services;
using BookApp.Domain.Entities;
using BookApp.Infrastructure.ExternalServices;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace BookApp.Tests;

// Baslik/yazar ile arama (GET /api/Books/search-online): birlestirme servisi, dis kaynak ayristirma ve endpoint.
// Hicbir test gercek ag veya gercek veritabani kullanmaz.

// ---------------------------------------------------------------------------------------------
// 1) BookSearchService: yerel katalog + dis kaynak birlestirme kurallari
// ---------------------------------------------------------------------------------------------
public class BookSearchServiceTests
{
    // ISBN-13 kontrol hanesi hesaplayan yardimci: n numarali, gecerli ve birbirinden farkli ISBN'ler uretir.
    private static string MakeIsbn(int n)
    {
        var first12 = "978" + n.ToString("D9");
        var sum = 0;
        for (var i = 0; i < 12; i++)
        {
            sum += (first12[i] - '0') * (i % 2 == 0 ? 1 : 3);
        }
        return first12 + (char)('0' + (10 - sum % 10) % 10);
    }

    private const string KnownIsbn13 = "9780306406157";
    private const string KnownIsbn10 = "0306406152"; // KnownIsbn13'un ISBN-10 karsiligi

    private static ExternalBookDto External(string title, string? isbn, string author = "Yazar") => new()
    {
        Title = title,
        Author = author,
        Isbn = isbn
    };

    private static BookSearchService Create(
        FakeBookRepository repo,
        params FakeProvider[] providers) => new(repo, providers);

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("a")]
    public async Task Search_TooShortQuery_ThrowsArgumentException(string? query)
    {
        var service = Create(new FakeBookRepository(), new FakeProvider());

        await Assert.ThrowsAsync<ArgumentException>(() => service.SearchAsync(query));
    }

    [Fact]
    public async Task Search_TooLongQuery_ThrowsArgumentException()
    {
        var service = Create(new FakeBookRepository(), new FakeProvider());

        await Assert.ThrowsAsync<ArgumentException>(
            () => service.SearchAsync(new string('x', BookSearchService.MaxQueryLength + 1)));
    }

    [Fact]
    public async Task Search_TrimsQueryBeforeCallingProviders()
    {
        var provider = new FakeProvider();
        var service = Create(new FakeBookRepository(), provider);

        await service.SearchAsync("  sabahattin ali  ");

        Assert.Equal("sabahattin ali", provider.LastQuery);
    }

    [Fact]
    public async Task Search_LocalCatalogResultsComeFirstAndAreMarkedInCatalog()
    {
        var repo = new FakeBookRepository();
        repo.Books.Add(new Book { Id = 7, Title = "Yerel Kitap", Author = "Yerel Yazar", Isbn = MakeIsbn(1), PageCount = 200, PublishedYear = 1999, Genre = "Roman" });
        var provider = new FakeProvider(External("Dış Kitap", MakeIsbn(2)));
        var service = Create(repo, provider);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(2, response.Items.Count);
        Assert.True(response.Items[0].InCatalog);
        Assert.Equal(7, response.Items[0].BookId);
        Assert.Equal("Yerel Kitap", response.Items[0].Title);
        Assert.Equal(200, response.Items[0].PageCount);
        Assert.False(response.Items[1].InCatalog);
        Assert.Null(response.Items[1].BookId);
        Assert.False(response.ExternalUnavailable);
    }

    [Fact]
    public async Task Search_LocalBooksWithoutIsbn_AreSkipped()
    {
        var repo = new FakeBookRepository();
        repo.Books.Add(new Book { Id = 1, Title = "Isbnsiz", Author = "A", Isbn = null });
        var service = Create(repo, new FakeProvider());

        var response = await service.SearchAsync("isbnsiz");

        Assert.Empty(response.Items);
    }

    [Fact]
    public async Task Search_ExternalResultsWithoutOrWithInvalidIsbn_AreDropped()
    {
        var provider = new FakeProvider(
            External("Isbnsiz", null),
            External("Bos", "  "),
            External("Gecersiz kontrol hanesi", "9780306406158"),
            External("Kitap degil barkodu", "4006381333931"),
            External("Gecerli", MakeIsbn(3)));
        var service = Create(new FakeBookRepository(), provider);

        var response = await service.SearchAsync("kitap");

        var only = Assert.Single(response.Items);
        Assert.Equal("Gecerli", only.Title);
    }

    [Fact]
    public async Task Search_Isbn10IsConvertedToIsbn13_AndDeduplicatedAgainstCatalog()
    {
        var repo = new FakeBookRepository();
        repo.Books.Add(new Book { Id = 5, Title = "Katalogdaki", Author = "A", Isbn = KnownIsbn13 });
        // Ayni kitap dis kaynakta ISBN-10 ile geliyor: tekrar listelenmemeli, katalogdaki kazanmali.
        var provider = new FakeProvider(External("Dış kaynaktaki", KnownIsbn10));
        var service = Create(repo, provider);

        var response = await service.SearchAsync("katalog");

        var only = Assert.Single(response.Items);
        Assert.Equal(5, only.BookId);
        Assert.Equal(KnownIsbn13, only.Isbn);
    }

    [Fact]
    public async Task Search_ExternalIsbn10_ReturnsNormalizedIsbn13()
    {
        var provider = new FakeProvider(External("On haneli", KnownIsbn10));
        var service = Create(new FakeBookRepository(), provider);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(KnownIsbn13, Assert.Single(response.Items).Isbn);
    }

    [Fact]
    public async Task Search_DuplicateIsbnAcrossProviders_AppearsOnce_FirstProviderWins()
    {
        var google = new FakeProvider(External("Google surumu", KnownIsbn13));
        var openLibrary = new FakeProvider(External("Open Library surumu", KnownIsbn10), External("Baska kitap", MakeIsbn(4)));
        var service = Create(new FakeBookRepository(), google, openLibrary);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(2, response.Items.Count);
        Assert.Equal("Google surumu", response.Items[0].Title);
        Assert.Equal("Baska kitap", response.Items[1].Title);
    }

    [Fact]
    public async Task Search_WhenFirstProviderGivesEnoughResults_SecondIsNotCalled()
    {
        var google = new FakeProvider(Enumerable.Range(1, 10).Select(i => External($"G{i}", MakeIsbn(i))).ToArray());
        var openLibrary = new FakeProvider(External("OL", MakeIsbn(500)));
        var service = Create(new FakeBookRepository(), google, openLibrary);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(10, response.Items.Count);
        Assert.Equal(0, openLibrary.CallCount);
    }

    [Fact]
    public async Task Search_WhenFirstProviderGivesFewResults_SecondSupplementsThem()
    {
        var google = new FakeProvider(External("G1", MakeIsbn(1)));
        var openLibrary = new FakeProvider(External("OL1", MakeIsbn(2)));
        var service = Create(new FakeBookRepository(), google, openLibrary);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(new[] { "G1", "OL1" }, response.Items.Select(i => i.Title));
        Assert.Equal(1, openLibrary.CallCount);
    }

    [Fact]
    public async Task Search_ResultsAreCappedAtTwenty()
    {
        var repo = new FakeBookRepository();
        for (var i = 1; i <= 10; i++)
        {
            repo.Books.Add(new Book { Id = i, Title = $"Kitap L{i}", Author = "A", Isbn = MakeIsbn(i) });
        }

        var google = new FakeProvider(Enumerable.Range(100, 15).Select(i => External($"G{i}", MakeIsbn(i))).ToArray());
        var openLibrary = new FakeProvider(Enumerable.Range(200, 15).Select(i => External($"O{i}", MakeIsbn(i))).ToArray());
        var service = Create(repo, google, openLibrary);

        var response = await service.SearchAsync("kitap");

        Assert.Equal(20, response.Items.Count);
        Assert.Equal(10, response.Items.Count(i => i.InCatalog));
    }

    [Fact]
    public async Task Search_WhenFirstProviderFails_SecondProviderResultsAreUsed()
    {
        var google = FakeProvider.Failing();
        var openLibrary = new FakeProvider(External("OL1", MakeIsbn(1)));
        var service = Create(new FakeBookRepository(), google, openLibrary);

        var response = await service.SearchAsync("kitap");

        Assert.Equal("OL1", Assert.Single(response.Items).Title);
        // Bir kaynak yanit verdigi icin "cevrimici arama kullanilamiyor" denmez.
        Assert.False(response.ExternalUnavailable);
    }

    [Fact]
    public async Task Search_WhenAllProvidersFail_AndCatalogHasResults_ReturnsCatalogWithFlag()
    {
        var repo = new FakeBookRepository();
        repo.Books.Add(new Book { Id = 9, Title = "Katalogda", Author = "A", Isbn = MakeIsbn(9) });
        var service = Create(repo, FakeProvider.Failing(), FakeProvider.Failing());

        var response = await service.SearchAsync("katalogda");

        Assert.Equal(9, Assert.Single(response.Items).BookId);
        Assert.True(response.ExternalUnavailable);
    }

    [Fact]
    public async Task Search_WhenAllProvidersFail_AndNothingInCatalog_ThrowsServiceUnavailable()
    {
        var service = Create(new FakeBookRepository(), FakeProvider.Failing(), FakeProvider.Failing());

        // "Sonuc yok" demek yaniltici olur: servis sorunu bildirilmeli.
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(() => service.SearchAsync("kitap"));
    }

    [Fact]
    public async Task Search_WhenProvidersRespondWithNothing_ReturnsEmptyList_NotAnError()
    {
        var service = Create(new FakeBookRepository(), new FakeProvider(), new FakeProvider());

        var response = await service.SearchAsync("olmayan kitap adi");

        Assert.Empty(response.Items);
        Assert.False(response.ExternalUnavailable);
    }

    [Fact]
    public async Task Search_DoesNotWriteAnythingToTheCatalog()
    {
        var repo = new FakeBookRepository();
        var service = Create(repo, new FakeProvider(External("Dis", MakeIsbn(1))));

        await service.SearchAsync("dis");

        Assert.Empty(repo.Books);
        Assert.Equal(0, repo.AddCallCount);
    }
}

// ---------------------------------------------------------------------------------------------
// 2) Google Books ve Open Library arama saglayicilari: JSON ayristirma ve hata esleme
// ---------------------------------------------------------------------------------------------
public class ExternalSearchProviderTests
{
    private const string GoogleJson = """
    {
      "items": [
        { "volumeInfo": {
            "title": "Kürk Mantolu Madonna",
            "authors": ["Sabahattin Ali"],
            "publishedDate": "1943-05-01",
            "pageCount": 160,
            "categories": ["Fiction", "Classics"],
            "imageLinks": { "thumbnail": "http://books.google.com/cover.jpg" },
            "industryIdentifiers": [
              { "type": "ISBN_10", "identifier": "9753638027" },
              { "type": "ISBN_13", "identifier": "9789753638029" } ] } },
        { "volumeInfo": { "title": "Isbnsiz Kitap", "authors": [] } },
        { "volumeInfo": { "authors": ["Basliksiz"] } },
        { "somethingElse": 1 }
      ]
    }
    """;

    private const string OpenLibraryJson = """
    {
      "docs": [
        { "title": "Test Book", "author_name": ["Ada", "Bob"],
          "isbn": ["1234567890", "9780306406157", "0306406152"],
          "cover_i": 12345, "first_publish_year": 1999,
          "number_of_pages_median": 321, "subject": ["Fiction", "Other"] },
        { "title": "No Isbn" },
        { "author_name": ["Titleless"] }
      ]
    }
    """;

    private static GoogleBooksSearchService Google(FakeHandler handler, string? apiKey = null)
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(apiKey is null
                ? new Dictionary<string, string?>()
                : new Dictionary<string, string?> { ["ExternalApis:GoogleBooks:ApiKey"] = apiKey })
            .Build();

        return new GoogleBooksSearchService(new FakeHttpClientFactory(handler), config);
    }

    private static OpenLibrarySearchService OpenLibrary(FakeHandler handler) =>
        new(new FakeHttpClientFactory(handler));

    // ---- Google Books ----

    [Fact]
    public async Task Google_ParsesVolumes_PrefersIsbn13_ConvertsCoverToHttps_SkipsTitlelessItems()
    {
        var handler = FakeHandler.Json(GoogleJson);

        var results = await Google(handler).SearchAsync("sabahattin ali", 20);

        // Basligi olmayan iki kayit atlanir; ISBN'siz olan donerken (filtre servis katmaninda).
        Assert.Equal(2, results.Count);

        var first = results[0];
        Assert.Equal("Kürk Mantolu Madonna", first.Title);
        Assert.Equal("Sabahattin Ali", first.Author);
        Assert.Equal("9789753638029", first.Isbn);
        Assert.Equal("https://books.google.com/cover.jpg", first.CoverImageUrl);
        Assert.Equal(1943, first.PublishedYear);
        Assert.Equal(160, first.PageCount);
        Assert.Equal("Fiction", first.Genre);

        Assert.Null(results[1].Isbn);
        Assert.Equal("Bilinmeyen Yazar", results[1].Author);
    }

    [Fact]
    public async Task Google_SendsEncodedQuery_AndLimits()
    {
        var handler = FakeHandler.Json("""{ "totalItems": 0 }""");

        await Google(handler).SearchAsync("harry potter & felsefe taşı", 20);

        // AbsoluteUri yuzde-kodlamayi korur (Uri.ToString() cozer).
        var url = handler.LastRequestUri!.AbsoluteUri;
        Assert.StartsWith("https://www.googleapis.com/books/v1/volumes?q=", url);
        Assert.Contains("harry%20potter%20%26%20felsefe%20ta%C5%9F%C4%B1", url);
        Assert.Contains("maxResults=20", url);
        Assert.Contains("printType=books", url);
        Assert.DoesNotContain("key=", url);
    }

    [Fact]
    public async Task Google_AppendsApiKey_WhenConfigured()
    {
        var handler = FakeHandler.Json("""{ "totalItems": 0 }""");

        await Google(handler, apiKey: "ABC123").SearchAsync("kitap", 10);

        Assert.Contains("&key=ABC123", handler.LastRequestUri!.AbsoluteUri);
    }

    [Fact]
    public async Task Google_NoItems_ReturnsEmptyList()
    {
        var results = await Google(FakeHandler.Json("""{ "totalItems": 0 }""")).SearchAsync("yok", 20);

        Assert.Empty(results);
    }

    [Fact]
    public async Task Google_NonSuccessStatus_ThrowsServiceUnavailable()
    {
        var ex = await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => Google(FakeHandler.Status(HttpStatusCode.InternalServerError)).SearchAsync("kitap", 20));

        Assert.Equal("Google Books", ex.ServiceName);
    }

    [Fact]
    public async Task Google_InvalidJson_ThrowsServiceUnavailable()
    {
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => Google(FakeHandler.Json("<html>bozuk</html>")).SearchAsync("kitap", 20));
    }

    [Fact]
    public async Task Google_NetworkError_ThrowsServiceUnavailable()
    {
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => Google(FakeHandler.Throwing(new HttpRequestException("ag yok"))).SearchAsync("kitap", 20));
    }

    [Fact]
    public async Task Google_TimeoutWithoutCancellation_ThrowsServiceUnavailable()
    {
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => Google(FakeHandler.Throwing(new TaskCanceledException("zaman asimi"))).SearchAsync("kitap", 20));
    }

    [Fact]
    public async Task Google_WhenCallerCancels_PropagatesCancellation_NotServiceUnavailable()
    {
        using var cts = new CancellationTokenSource();
        cts.Cancel();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(
            () => Google(FakeHandler.Json("""{ "totalItems": 0 }""")).SearchAsync("kitap", 20, cts.Token));
    }

    // ---- Open Library ----

    [Fact]
    public async Task OpenLibrary_ParsesDocs_PicksIsbn13_BuildsCoverUrl_SkipsTitlelessDocs()
    {
        var handler = FakeHandler.Json(OpenLibraryJson);

        var results = await OpenLibrary(handler).SearchAsync("test", 20);

        Assert.Equal(2, results.Count);

        var first = results[0];
        Assert.Equal("Test Book", first.Title);
        Assert.Equal("Ada, Bob", first.Author);
        Assert.Equal("9780306406157", first.Isbn); // 13 haneli 978'li tercih edilir
        Assert.Equal("https://covers.openlibrary.org/b/id/12345-M.jpg", first.CoverImageUrl);
        Assert.Equal(1999, first.PublishedYear);
        Assert.Equal(321, first.PageCount);
        Assert.Equal("Fiction", first.Genre);

        Assert.Null(results[1].Isbn);
        Assert.Null(results[1].CoverImageUrl);
        Assert.Equal("Bilinmeyen Yazar", results[1].Author);
    }

    [Fact]
    public async Task OpenLibrary_SendsEncodedQuery_AndRequestedFields()
    {
        var handler = FakeHandler.Json("""{ "docs": [] }""");

        await OpenLibrary(handler).SearchAsync("yaşar kemal", 15);

        var url = handler.LastRequestUri!.AbsoluteUri;
        Assert.StartsWith("https://openlibrary.org/search.json?q=", url);
        Assert.Contains("ya%C5%9Far%20kemal", url);
        Assert.Contains("limit=15", url);
        Assert.Contains("fields=title,author_name,isbn,cover_i", url);
    }

    [Fact]
    public async Task OpenLibrary_SkipsInvalidIsbns_AndPicksFirstValidOne()
    {
        // Ilk 13 haneli ISBN'in kontrol hanesi hatali (Open Library verisinde olabilir): gecerli olan secilmeli.
        var json = """{ "docs": [ { "title": "Cok baski", "isbn": ["9780306406158", "9780306406157"] } ] }""";

        var results = await OpenLibrary(FakeHandler.Json(json)).SearchAsync("baski", 20);

        Assert.Equal("9780306406157", Assert.Single(results).Isbn);
    }

    [Fact]
    public async Task OpenLibrary_NoValidIsbn_ReturnsNullIsbn()
    {
        var json = """{ "docs": [ { "title": "Hatali", "isbn": ["9780306406158", "123"] } ] }""";

        var results = await OpenLibrary(FakeHandler.Json(json)).SearchAsync("hatali", 20);

        Assert.Null(Assert.Single(results).Isbn);
    }

    [Fact]
    public async Task OpenLibrary_FallsBackToIsbn10_WhenNo13DigitIsbn()
    {
        var json = """{ "docs": [ { "title": "Eski", "isbn": ["0306406152"] } ] }""";

        var results = await OpenLibrary(FakeHandler.Json(json)).SearchAsync("eski", 20);

        Assert.Equal("0306406152", Assert.Single(results).Isbn);
    }

    [Fact]
    public async Task OpenLibrary_NoDocs_ReturnsEmptyList()
    {
        var results = await OpenLibrary(FakeHandler.Json("""{ "docs": [] }""")).SearchAsync("yok", 20);

        Assert.Empty(results);
    }

    [Fact]
    public async Task OpenLibrary_NonSuccessStatus_ThrowsServiceUnavailable()
    {
        var ex = await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => OpenLibrary(FakeHandler.Status(HttpStatusCode.ServiceUnavailable)).SearchAsync("kitap", 20));

        Assert.Equal("Open Library", ex.ServiceName);
    }

    [Fact]
    public async Task OpenLibrary_InvalidJson_ThrowsServiceUnavailable()
    {
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => OpenLibrary(FakeHandler.Json("not json")).SearchAsync("kitap", 20));
    }

    [Fact]
    public async Task OpenLibrary_NetworkError_ThrowsServiceUnavailable()
    {
        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => OpenLibrary(FakeHandler.Throwing(new HttpRequestException("ag yok"))).SearchAsync("kitap", 20));
    }
}

// ---------------------------------------------------------------------------------------------
// 3) Endpoint: GET /api/Books/search-online
// ---------------------------------------------------------------------------------------------
public class BookSearchEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public BookSearchEndpointTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateAuthorizedClientAsync(WebApplicationFactory<Program> factory)
    {
        var username = $"search_{Guid.NewGuid():N}";
        var email = $"{username}@test.com";
        const string password = "Password123!";

        using (var scope = factory.Services.CreateScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
            var result = await userManager.CreateAsync(new User { UserName = username, Email = email }, password);
            Assert.True(result.Succeeded, string.Join(", ", result.Errors.Select(e => e.Description)));
        }

        var client = factory.CreateClient();

        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = password });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.NotNull(auth);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.Token);
        return client;
    }

    // Arama servisini sahtesiyle degistirir (gercek servis InMemory veritabaninda desteklenmeyen ILike kullanir).
    private WebApplicationFactory<Program> WithSearchService(IBookSearchService fake) =>
        _factory.WithWebHostBuilder(builder => builder.ConfigureServices(services =>
        {
            var existing = services.Where(d => d.ServiceType == typeof(IBookSearchService)).ToList();
            foreach (var descriptor in existing)
            {
                services.Remove(descriptor);
            }

            services.AddSingleton(fake);
        }));

    [Fact]
    public async Task SearchOnline_WithoutToken_Returns401()
    {
        using var client = _factory.CreateClient();

        using var response = await client.GetAsync("/api/books/search-online?query=kitap");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Theory]
    [InlineData("")]
    [InlineData("a")]
    public async Task SearchOnline_TooShortQuery_Returns400_WithMessage(string query)
    {
        using var client = await CreateAuthorizedClientAsync(_factory);

        using var response = await client.GetAsync($"/api/books/search-online?query={query}");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("en az 2 karakter", body);
    }

    [Fact]
    public async Task SearchOnline_MissingQuery_Returns400()
    {
        using var client = await CreateAuthorizedClientAsync(_factory);

        using var response = await client.GetAsync("/api/books/search-online");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task SearchOnline_Success_Returns200_WithCamelCaseShape()
    {
        var fake = new StubSearchService(_ => Task.FromResult(new BookSearchResponse
        {
            Items =
            {
                new BookSearchResultDto { Isbn = "9780306406157", Title = "Kitap", Author = "Yazar", PublishedYear = 1999, InCatalog = true, BookId = 7 },
                new BookSearchResultDto { Isbn = "9791032305690", Title = "Dis", Author = "Yazar 2", CoverImageUrl = "https://x/c.jpg", InCatalog = false }
            },
            ExternalUnavailable = false
        }));

        using var factory = WithSearchService(fake);
        using var client = await CreateAuthorizedClientAsync(factory);

        using var response = await client.GetAsync("/api/books/search-online?query=%20kitap%20");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(" kitap ", fake.LastQuery);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        var root = json.RootElement;
        Assert.False(root.GetProperty("externalUnavailable").GetBoolean());

        var items = root.GetProperty("items");
        Assert.Equal(2, items.GetArrayLength());
        Assert.Equal("9780306406157", items[0].GetProperty("isbn").GetString());
        Assert.True(items[0].GetProperty("inCatalog").GetBoolean());
        Assert.Equal(7, items[0].GetProperty("bookId").GetInt32());
        Assert.Equal(1999, items[0].GetProperty("publishedYear").GetInt32());
        Assert.False(items[1].GetProperty("inCatalog").GetBoolean());
        Assert.Equal(JsonValueKind.Null, items[1].GetProperty("bookId").ValueKind);
    }

    [Fact]
    public async Task SearchOnline_ServiceUnavailable_Returns503_WithMessage()
    {
        var fake = new StubSearchService(_ => throw new ExternalServiceUnavailableException("Kitap servisleri", "kapali"));

        using var factory = WithSearchService(fake);
        using var client = await CreateAuthorizedClientAsync(factory);

        using var response = await client.GetAsync("/api/books/search-online?query=kitap");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        var body = await response.Content.ReadAsStringAsync();
        Assert.Contains("şu an yanıt vermiyor", body);
    }

    // Hiz siniri: kullanici basina dakikada 30 istek; 31. istek 429. Gecersiz (kisa) sorgular dis servise
    // gitmedigi icin gercek servisle guvenle denenebilir.
    [Fact]
    public async Task SearchOnline_ThirtyFirstRequestWithinAMinute_Returns429()
    {
        using var client = await CreateAuthorizedClientAsync(_factory);

        for (var i = 0; i < 30; i++)
        {
            using var response = await client.GetAsync("/api/books/search-online?query=a");
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        }

        using var limited = await client.GetAsync("/api/books/search-online?query=a");

        Assert.Equal(HttpStatusCode.TooManyRequests, limited.StatusCode);
        var body = await limited.Content.ReadAsStringAsync();
        Assert.Contains("Çok fazla istek", body);
    }

    [Fact]
    public async Task SearchOnline_RateLimitIsPerUser()
    {
        using var first = await CreateAuthorizedClientAsync(_factory);
        for (var i = 0; i < 31; i++)
        {
            using var _ = await first.GetAsync("/api/books/search-online?query=a");
        }

        using var second = await CreateAuthorizedClientAsync(_factory);
        using var response = await second.GetAsync("/api/books/search-online?query=a");

        // Ikinci kullanici etkilenmez (hala 400 alir, 429 degil).
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task ExistingIsbnSearchEndpoint_IsStillReachable()
    {
        using var client = await CreateAuthorizedClientAsync(_factory);

        // Gecersiz ISBN dis servise gitmeden 400 doner; yeni route mevcut ISBN aramasini bozmaz.
        using var response = await client.GetAsync("/api/books/search-by-isbn?isbn=invalid-isbn");

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}

// ---------------------------------------------------------------------------------------------
// Test yardimcilari
// ---------------------------------------------------------------------------------------------

internal sealed class FakeProvider : IExternalBookSearchProvider
{
    private readonly List<ExternalBookDto> _results;
    private readonly bool _fails;

    public FakeProvider(params ExternalBookDto[] results)
    {
        _results = results.ToList();
    }

    private FakeProvider(bool fails)
    {
        _results = new List<ExternalBookDto>();
        _fails = fails;
    }

    public static FakeProvider Failing() => new(fails: true);

    public int CallCount { get; private set; }
    public string? LastQuery { get; private set; }

    public Task<List<ExternalBookDto>> SearchAsync(string query, int maxResults, CancellationToken cancellationToken = default)
    {
        CallCount++;
        LastQuery = query;

        if (_fails)
        {
            throw new ExternalServiceUnavailableException("Sahte kaynak", "kapali");
        }

        return Task.FromResult(_results.ToList());
    }
}

internal sealed class FakeBookRepository : IBookRepository
{
    public List<Book> Books { get; } = new();
    public int AddCallCount { get; private set; }

    public Task<Book?> GetByIdAsync(int id) => Task.FromResult(Books.FirstOrDefault(b => b.Id == id));

    public Task<Book?> GetByIsbnAsync(string isbn) => Task.FromResult(Books.FirstOrDefault(b => b.Isbn == isbn));

    // Gercek repository gibi baslik/yazarda buyuk-kucuk harf duyarsiz arar.
    public Task<(List<Book> Items, int TotalCount)> GetPagedAsync(string? search, int page, int pageSize)
    {
        var query = Books.AsEnumerable();

        if (!string.IsNullOrWhiteSpace(search))
        {
            var text = search.Trim();
            query = query.Where(b =>
                b.Title.Contains(text, StringComparison.OrdinalIgnoreCase) ||
                b.Author.Contains(text, StringComparison.OrdinalIgnoreCase));
        }

        var all = query.OrderBy(b => b.Title).ToList();
        return Task.FromResult((all.Skip((page - 1) * pageSize).Take(pageSize).ToList(), all.Count));
    }

    public Task<bool> IsInAnyLibraryAsync(int bookId) => Task.FromResult(false);

    public Task AddAsync(Book book)
    {
        AddCallCount++;
        Books.Add(book);
        return Task.CompletedTask;
    }

    public Task UpdateAsync(Book book) => Task.CompletedTask;
    public Task<int?> GetMaxCurrentPageAsync(int bookId) => Task.FromResult<int?>(null);
    public Task<int?> GetMaxNonReadCurrentPageAsync(int bookId) => Task.FromResult<int?>(null);
    public Task<List<UserBook>> GetReadUserBooksByBookIdAsync(int bookId) => Task.FromResult(new List<UserBook>());
    public Task DeleteAsync(Book book) => Task.CompletedTask;
}

internal sealed class StubSearchService : IBookSearchService
{
    private readonly Func<string?, Task<BookSearchResponse>> _handler;

    public StubSearchService(Func<string?, Task<BookSearchResponse>> handler)
    {
        _handler = handler;
    }

    public string? LastQuery { get; private set; }

    public Task<BookSearchResponse> SearchAsync(string? query, CancellationToken cancellationToken = default)
    {
        LastQuery = query;
        return _handler(query);
    }
}

internal sealed class FakeHttpClientFactory : IHttpClientFactory
{
    private readonly HttpMessageHandler _handler;

    public FakeHttpClientFactory(HttpMessageHandler handler)
    {
        _handler = handler;
    }

    public HttpClient CreateClient(string name) => new(_handler, disposeHandler: false);
}

internal sealed class FakeHandler : HttpMessageHandler
{
    private readonly Func<HttpResponseMessage> _respond;

    private FakeHandler(Func<HttpResponseMessage> respond)
    {
        _respond = respond;
    }

    public Uri? LastRequestUri { get; private set; }

    public static FakeHandler Json(string json) =>
        new(() => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, System.Text.Encoding.UTF8, "application/json")
        });

    public static FakeHandler Status(HttpStatusCode status) => new(() => new HttpResponseMessage(status));

    public static FakeHandler Throwing(Exception exception) => new(() => throw exception);

    protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
    {
        cancellationToken.ThrowIfCancellationRequested();
        LastRequestUri = request.RequestUri;
        return Task.FromResult(_respond());
    }
}
