using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Application.DTOs.Statistics;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using BookApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BookApp.Tests;

// GET /api/Statistics/overview?year=YYYY: okuma bilgileri (okunan, favori, yazar, tür, puanlar) o yıl bitirilen
// kitaplardan; toplam ve durum dağılımı o yıl kitaplığa eklenen kitaplardan. year verilmezse tüm zamanlar.
public class OverviewYearFilterTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public OverviewYearFilterTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateUserClientAsync(string email)
    {
        const string password = "Password123!";
        using (var scope = _factory.Services.CreateScope())
        {
            var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
            if (await userManager.FindByEmailAsync(email) == null)
            {
                var result = await userManager.CreateAsync(new User { UserName = email.Split('@')[0], Email = email }, password);
                Assert.True(result.Succeeded);
            }
        }

        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = password });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.Token);
        return client;
    }

    private async Task<int> CreateUserBookAsync(HttpClient client, string author, string genre, Action<UserBook> shape)
    {
        var res = await client.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = $"Yil Filtresi {Guid.NewGuid():N}",
            Author = author,
            Genre = genre
        });
        res.EnsureSuccessStatusCode();
        var book = await res.Content.ReadFromJsonAsync<BookResponse>();

        var add = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id });
        add.EnsureSuccessStatusCode();
        var userBook = await add.Content.ReadFromJsonAsync<UserBookDto>();

        using var scope = _factory.Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var entity = await db.UserBooks.SingleAsync(x => x.Id == userBook!.Id);
        shape(entity);
        await db.SaveChangesAsync();
        return entity.Id;
    }

    private static Action<UserBook> ReadIn(int year, decimal rating, bool favorite, int addedYear) => ub =>
    {
        ub.Status = ReadingStatus.Read;
        ub.FinishedYear = year;
        ub.FinishedMonth = 6;
        ub.FinishedDay = 1;
        ub.Rating = rating;
        ub.IsFavorite = favorite;
        ub.AddedAt = new DateTime(addedYear, 3, 1, 0, 0, 0, DateTimeKind.Utc);
    };

    [Fact]
    public async Task Overview_WithYear_UsesOnlyThatYearsBooks()
    {
        var client = await CreateUserClientAsync("overview_year@test.com");
        var old = await CreateUserBookAsync(client, "Eski Yazar", "Roman", ReadIn(2024, 5m, favorite: true, addedYear: 2024));
        var recent = await CreateUserBookAsync(client, "Yeni Yazar", "Fantastik", ReadIn(2025, 3m, favorite: false, addedYear: 2025));
        await CreateUserBookAsync(client, "Bekleyen Yazar", "Roman", ub => ub.AddedAt = new DateTime(2025, 8, 1, 0, 0, 0, DateTimeKind.Utc));

        var all = (await client.GetFromJsonAsync<OverviewStatisticsDto>("/api/statistics/overview"))!;
        Assert.Null(all.Year);
        Assert.Equal(3, all.TotalBooks);
        Assert.Equal(2, all.ReadCount);
        Assert.Equal(1, all.FavoriteCount);
        Assert.Equal(2, all.TopAuthors.Count);

        var y2025 = (await client.GetFromJsonAsync<OverviewStatisticsDto>("/api/statistics/overview?year=2025"))!;
        Assert.Equal(2025, y2025.Year);
        Assert.Equal(2, y2025.TotalBooks); // 2025'te eklenen iki kitap
        Assert.Equal(1, y2025.StatusCounts.Single(s => s.Status == ReadingStatus.Read).Count);
        Assert.Equal(1, y2025.StatusCounts.Single(s => s.Status == ReadingStatus.NotStarted).Count);
        Assert.Equal(1, y2025.ReadCount);
        Assert.Equal(0, y2025.FavoriteCount);
        Assert.Equal("Yeni Yazar", Assert.Single(y2025.TopAuthors).Name);
        Assert.Equal("Fantastik", Assert.Single(y2025.TopGenres).Name);
        Assert.Equal(recent, Assert.Single(y2025.TopRatedBooks).UserBookId);
        Assert.Equal(1, y2025.RatingDistribution.Sum(b => b.Count));

        var y2024 = (await client.GetFromJsonAsync<OverviewStatisticsDto>("/api/statistics/overview?year=2024"))!;
        Assert.Equal(1, y2024.TotalBooks);
        Assert.Equal(1, y2024.FavoriteCount);
        Assert.Equal(old, Assert.Single(y2024.TopRatedBooks).UserBookId);
    }

    [Fact]
    public async Task Overview_WithOutOfRangeYear_Returns400()
    {
        var client = await CreateUserClientAsync("overview_year_bad@test.com");
        var res = await client.GetAsync("/api/statistics/overview?year=1990");
        Assert.Equal(HttpStatusCode.BadRequest, res.StatusCode);
    }
}
