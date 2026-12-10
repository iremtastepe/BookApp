using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Application.DTOs.Statistics;
using BookApp.Application.Helpers;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using BookApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BookApp.Tests;

// Tur listesi (GenreCatalog), kullaniciya ozel tur (PUT /api/Library/{id}/genre), "turu eksik" filtresi
// ve istatistiklerin gecerli ture (kullanicinin secimi ?? katalog) gore sayilmasi.
public class GenreCatalogTests
{
    [Theory]
    [InlineData("Romantik", "Romantik")]
    [InlineData("romantik", "Romantik")]
    [InlineData("  bilim kurgu ", "Bilim Kurgu")]
    [InlineData("KİŞİSEL GELİŞİM", "Kişisel Gelişim")]
    public void Find_AcceptsListedGenres_CaseInsensitive(string input, string expected)
        => Assert.Equal(expected, GenreCatalog.Find(input));

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("Fiction")]
    [InlineData("Roman Türü")]
    public void Find_RejectsUnlistedValues(string? input)
        => Assert.Null(GenreCatalog.Find(input));

    [Theory]
    [InlineData("fantastik", "Fantastik")]
    [InlineData("Fiction", "Roman")]
    [InlineData("Juvenile Fiction", "Çocuk")]
    [InlineData("Fiction / Science Fiction / General", "Bilim Kurgu")]
    [InlineData("Fiction / Romance / Contemporary", "Romantik")]
    [InlineData("Literature, Turkish", "Roman")]
    [InlineData("Amerikan Romanı", "Roman")]
    [InlineData("Communism", "Siyaset")]
    [InlineData("Detective and mystery stories", "Polisiye")]
    [InlineData("Biography & Autobiography", "Biyografi")]
    public void Normalize_MapsExternalCategories(string raw, string expected)
        => Assert.Equal(expected, GenreCatalog.Normalize(raw));

    [Theory]
    [InlineData(null)]
    [InlineData("   ")]
    [InlineData("Cooking")]
    [InlineData("Başka bir şey")]
    public void Normalize_ReturnsNull_WhenNoMatch(string? raw)
        => Assert.Null(GenreCatalog.Normalize(raw));
}

public class UserBookGenreEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public UserBookGenreEndpointTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateClientAsync(string email)
    {
        using (var scope = _factory.Services.CreateScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
            if (await userManager.FindByEmailAsync(email) is null)
            {
                var result = await userManager.CreateAsync(new User { UserName = email.Split('@')[0], Email = email }, "Password123!");
                Assert.True(result.Succeeded);
            }
        }

        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = "Password123!" });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.Token);
        return client;
    }

    private static async Task<BookResponse> CreateBookAsync(HttpClient client, string title, string? genre = null)
    {
        var res = await client.PostAsJsonAsync("/api/books", new CreateBookRequest { Title = title, Author = "Yazar", Genre = genre });
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<BookResponse>())!;
    }

    private static async Task<UserBookDto> AddAsync(HttpClient client, int bookId)
    {
        var res = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = bookId });
        res.EnsureSuccessStatusCode();
        return (await res.Content.ReadFromJsonAsync<UserBookDto>())!;
    }

    private static Task<HttpResponseMessage> PutGenreAsync(HttpClient client, int userBookId, string? genre)
        => client.PutAsJsonAsync($"/api/library/{userBookId}/genre", new UpdateUserBookGenreRequest { Genre = genre });

    private async Task MarkReadAsync(int userBookId)
    {
        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var ub = await db.UserBooks.SingleAsync(x => x.Id == userBookId);
        ub.Status = ReadingStatus.Read;
        await db.SaveChangesAsync();
    }

    [Fact]
    public async Task CreateBook_StoresListedGenre_InCanonicalSpelling()
    {
        var client = await CreateClientAsync("genre_create@test.com");
        var book = await CreateBookAsync(client, "Tür Kitabı", "romantik");
        Assert.Equal("Romantik", book.Genre);
    }

    [Fact]
    public async Task CreateBook_UnlistedGenre_Returns400()
    {
        var client = await CreateClientAsync("genre_create_bad@test.com");
        var res = await client.PostAsJsonAsync("/api/books", new CreateBookRequest { Title = "Kötü Tür", Author = "Yazar", Genre = "Yemek" });
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task LibraryItem_UsesCatalogGenre_UntilUserChoosesOne()
    {
        var client = await CreateClientAsync("genre_default@test.com");
        var book = await CreateBookAsync(client, "Katalog Türü", "Fantastik");
        var ub = await AddAsync(client, book.Id);

        Assert.Equal("Fantastik", ub.Genre);
        Assert.False(ub.HasCustomGenre);
    }

    [Fact]
    public async Task UpdateGenre_IsPersonal_AndDoesNotChangeCatalogOrOtherUsers()
    {
        var userA = await CreateClientAsync("genre_a@test.com");
        var userB = await CreateClientAsync("genre_b@test.com");
        var book = await CreateBookAsync(userA, "Ortak Kitap", "Roman");
        var ubA = await AddAsync(userA, book.Id);
        var ubB = await AddAsync(userB, book.Id);

        var res = await PutGenreAsync(userA, ubA.Id, "Romantik");
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var updated = (await res.Content.ReadFromJsonAsync<UserBookDto>())!;
        Assert.Equal("Romantik", updated.Genre);
        Assert.True(updated.HasCustomGenre);

        var other = (await userB.GetFromJsonAsync<UserBookDto>($"/api/library/{ubB.Id}"))!;
        Assert.Equal("Roman", other.Genre);
        Assert.False(other.HasCustomGenre);

        var catalog = (await userA.GetFromJsonAsync<BookResponse>($"/api/books/{book.Id}"))!;
        Assert.Equal("Roman", catalog.Genre);
    }

    [Fact]
    public async Task UpdateGenre_Null_RestoresCatalogGenre()
    {
        var client = await CreateClientAsync("genre_reset@test.com");
        var book = await CreateBookAsync(client, "Sıfırlanan", "Tarih");
        var ub = await AddAsync(client, book.Id);
        (await PutGenreAsync(client, ub.Id, "Biyografi")).EnsureSuccessStatusCode();

        var res = await PutGenreAsync(client, ub.Id, null);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var reset = (await res.Content.ReadFromJsonAsync<UserBookDto>())!;
        Assert.Equal("Tarih", reset.Genre);
        Assert.False(reset.HasCustomGenre);
    }

    [Fact]
    public async Task UpdateGenre_UnlistedGenre_Returns400()
    {
        var client = await CreateClientAsync("genre_bad@test.com");
        var book = await CreateBookAsync(client, "Geçersiz");
        var ub = await AddAsync(client, book.Id);

        var res = await PutGenreAsync(client, ub.Id, "Fiction");
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }

    [Fact]
    public async Task UpdateGenre_ArchivedBook_Returns409()
    {
        var client = await CreateClientAsync("genre_archived@test.com");
        var book = await CreateBookAsync(client, "Arşivdeki");
        var ub = await AddAsync(client, book.Id);
        (await client.PostAsync($"/api/library/{ub.Id}/archive", null)).EnsureSuccessStatusCode();

        var res = await PutGenreAsync(client, ub.Id, "Şiir");
        Assert.Equal(HttpStatusCode.Conflict, res.StatusCode);
    }

    [Fact]
    public async Task UpdateGenre_OtherUsersBook_Returns404()
    {
        var owner = await CreateClientAsync("genre_owner@test.com");
        var stranger = await CreateClientAsync("genre_stranger@test.com");
        var book = await CreateBookAsync(owner, "Başkasının");
        var ub = await AddAsync(owner, book.Id);

        var res = await PutGenreAsync(stranger, ub.Id, "Şiir");
        Assert.Equal(HttpStatusCode.NotFound, res.StatusCode);
    }

    [Fact]
    public async Task MissingGenreFilter_ReturnsOnlyBooksWithoutEffectiveGenre()
    {
        var client = await CreateClientAsync("genre_missing@test.com");
        var withCatalog = await AddAsync(client, (await CreateBookAsync(client, "Eksik Filtre Katalog", "Polisiye")).Id);
        var withCustom = await AddAsync(client, (await CreateBookAsync(client, "Eksik Filtre Kişisel")).Id);
        var without = await AddAsync(client, (await CreateBookAsync(client, "Eksik Filtre Boş")).Id);
        (await PutGenreAsync(client, withCustom.Id, "Deneme")).EnsureSuccessStatusCode();

        var page = (await client.GetFromJsonAsync<PagedResponse<UserBookDto>>("/api/library?missingGenre=true&pageSize=50"))!;
        var ids = page.Items.Select(x => x.Id).ToList();

        Assert.Contains(without.Id, ids);
        Assert.DoesNotContain(withCatalog.Id, ids);
        Assert.DoesNotContain(withCustom.Id, ids);
    }

    [Fact]
    public async Task Statistics_CountEffectiveGenre_PersonalChoiceWins()
    {
        var client = await CreateClientAsync("genre_stats@test.com");
        var a = await AddAsync(client, (await CreateBookAsync(client, "İstatistik 1", "Roman")).Id);
        var b = await AddAsync(client, (await CreateBookAsync(client, "İstatistik 2", "Roman")).Id);
        var c = await AddAsync(client, (await CreateBookAsync(client, "İstatistik 3")).Id);
        foreach (var ub in new[] { a, b, c })
            await MarkReadAsync(ub.Id);
        (await PutGenreAsync(client, b.Id, "Romantik")).EnsureSuccessStatusCode();

        var overview = (await client.GetFromJsonAsync<OverviewStatisticsDto>("/api/statistics/overview"))!;

        Assert.Equal(1, overview.TopGenres.Single(g => g.Name == "Roman").Count);
        Assert.Equal(1, overview.TopGenres.Single(g => g.Name == "Romantik").Count);
        Assert.Equal(1, overview.GenreMissingCount);
    }
    // Aylik ozetteki "Ayın türü" en yuksek puanli kitabin turudur: puanli kitap listesi gecerli turu tasir.
    [Fact]
    public async Task MonthlyHighestRatedBook_CarriesEffectiveGenre()
    {
        var client = await CreateClientAsync("genre_month_top@test.com");
        var top = await AddAsync(client, (await CreateBookAsync(client, "Ayın Kitabı", "Roman")).Id);
        var other = await AddAsync(client, (await CreateBookAsync(client, "Diğer Kitap", "Fantastik")).Id);
        (await PutGenreAsync(client, top.Id, "Romantik")).EnsureSuccessStatusCode();

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            foreach (var (id, rating) in new[] { (top.Id, 5m), (other.Id, 3m) })
            {
                var ub = await db.UserBooks.SingleAsync(x => x.Id == id);
                ub.Status = ReadingStatus.Read;
                ub.FinishedYear = 2026;
                ub.FinishedMonth = 11;
                ub.FinishedDay = 10;
                ub.Rating = rating;
            }
            await db.SaveChangesAsync();
        }

        var monthly = (await client.GetFromJsonAsync<MonthlyStatisticsDto>("/api/statistics/monthly?year=2026&month=11"))!;

        var highest = Assert.Single(monthly.HighestRatedBooks);
        Assert.Equal(top.Id, highest.UserBookId);
        Assert.Equal("Romantik", highest.Genre); // kullanicinin secimi katalogdaki turu ezer
        Assert.Equal("Fantastik", Assert.Single(monthly.LowestRatedBooks).Genre);
    }
}
