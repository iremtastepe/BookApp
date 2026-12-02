using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Application.DTOs.Statistics;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BookApp.Tests;

// Tek kitaplik kaydi ucu (GET /api/Library/{id}) ve "favori / puan / yorum yalnizca Okundu'da kullanilir,
// diger durumlarda saklanir" kurallarinin HTTP uzerinden dogrulanmasi.
public class LibraryItemAndReadOnlyRulesTests : IClassFixture<CustomWebApplicationFactory>
{
    private const string Password = "Password123!";

    private readonly CustomWebApplicationFactory _factory;

    public LibraryItemAndReadOnlyRulesTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<HttpClient> CreateClientAsync(string email)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();

        if (await userManager.FindByEmailAsync(email) is null)
        {
            var created = await userManager.CreateAsync(new User { UserName = email.Split('@')[0], Email = email }, Password);
            Assert.True(created.Succeeded);
        }

        var client = _factory.CreateClient();
        var login = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = Password });
        login.EnsureSuccessStatusCode();
        var auth = await login.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.Token);
        return client;
    }

    private static async Task<UserBookDto> AddBookAsync(HttpClient client, string title)
    {
        var created = await client.PostAsJsonAsync("/api/books", new CreateBookRequest { Title = title, Author = "Yazar", PageCount = 200 });
        created.EnsureSuccessStatusCode();
        var book = await created.Content.ReadFromJsonAsync<BookResponse>();

        var added = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id });
        added.EnsureSuccessStatusCode();
        return (await added.Content.ReadFromJsonAsync<UserBookDto>())!;
    }

    private static Task<HttpResponseMessage> PutStatus(HttpClient client, int id, ReadingStatus status)
        => client.PutAsJsonAsync($"/api/library/{id}/status", new UpdateUserBookStatusRequest
        {
            Status = status,
            FinishedDateUnknown = status == ReadingStatus.Read ? true : null
        });

    private static Task<HttpResponseMessage> PutFavorite(HttpClient client, int id, bool value)
        => client.PutAsJsonAsync($"/api/library/{id}/favorite", new SetFavoriteRequest { IsFavorite = value });

    private static Task<HttpResponseMessage> PutReview(HttpClient client, int id, decimal rating, string review)
        => client.PutAsJsonAsync($"/api/library/{id}/review", new UpdateReviewAndRatingRequest { Rating = rating, Review = review });

    private static async Task<UserBookDto> GetItemAsync(HttpClient client, int id)
    {
        var response = await client.GetAsync($"/api/library/{id}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<UserBookDto>())!;
    }

    private static async Task<UserBookDto> CreateRatedFavoriteAsync(HttpClient client, string title, decimal rating = 4.5m)
    {
        var item = await AddBookAsync(client, title);
        (await PutStatus(client, item.Id, ReadingStatus.Read)).EnsureSuccessStatusCode();
        (await PutFavorite(client, item.Id, true)).EnsureSuccessStatusCode();
        (await PutReview(client, item.Id, rating, "Güzeldi")).EnsureSuccessStatusCode();
        return item;
    }

    [Fact]
    public async Task GetById_ReturnsOwnRecord()
    {
        var client = await CreateClientAsync("item_own@test.com");
        var added = await AddBookAsync(client, "Tek Kayit");

        var item = await GetItemAsync(client, added.Id);

        Assert.Equal(added.Id, item.Id);
        Assert.Equal(added.BookId, item.BookId);
        Assert.Equal("Tek Kayit", item.Title);
        Assert.Equal(ReadingStatus.NotStarted, item.Status);
        Assert.Equal(200, item.PageCount);
    }

    [Fact]
    public async Task GetById_OtherUsersRecord_AndMissingRecord_Return404()
    {
        var owner = await CreateClientAsync("item_owner@test.com");
        var other = await CreateClientAsync("item_other@test.com");
        var added = await AddBookAsync(owner, "Sahipli Kayit");

        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/library/{added.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync("/api/library/999999")).StatusCode);
    }

    [Fact]
    public async Task OtherUser_CannotWriteRecord_Gets404_AndNothingChanges()
    {
        var owner = await CreateClientAsync("item_write_owner@test.com");
        var other = await CreateClientAsync("item_write_other@test.com");
        var added = await CreateRatedFavoriteAsync(owner, "Baskasina Kapali");
        var url = $"/api/library/{added.Id}";

        Assert.Equal(HttpStatusCode.NotFound, (await PutStatus(other, added.Id, ReadingStatus.Reading)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await PutFavorite(other, added.Id, false)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await PutReview(other, added.Id, 1m, "x")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"{url}/progress", new UpdateProgressRequest { CurrentPage = 5 })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"{url}/page-count", new UpdateUserBookPageCountRequest { PageCount = 50 })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"{url}/started-date", new UpdateStartedDateRequest { StartedDateUnknown = true })).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsJsonAsync($"{url}/finished-date", new UpdateFinishedDateRequest { FinishedDateUnknown = true })).StatusCode);

        var after = await GetItemAsync(owner, added.Id);
        Assert.Equal(ReadingStatus.Read, after.Status);
        Assert.True(after.IsFavorite);
        Assert.Equal(4.5m, after.Rating);
        Assert.Equal("Güzeldi", after.Review);
        Assert.Equal(200, after.PageCount);
    }

    [Fact]
    public async Task GetById_WithoutToken_Returns401()
    {
        var response = await _factory.CreateClient().GetAsync("/api/library/1");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task ArchivedRecord_IsReadable_ButNotWritable()
    {
        var client = await CreateClientAsync("item_archived@test.com");
        var added = await CreateRatedFavoriteAsync(client, "Arsivli Kayit");
        (await client.PostAsync($"/api/library/{added.Id}/archive", null)).EnsureSuccessStatusCode();

        var item = await GetItemAsync(client, added.Id);
        Assert.NotNull(item.ArchivedAt);

        Assert.Equal(HttpStatusCode.Conflict, (await PutStatus(client, added.Id, ReadingStatus.Reading)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await PutFavorite(client, added.Id, false)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await PutReview(client, added.Id, 1m, "x")).StatusCode);

        var after = await GetItemAsync(client, added.Id);
        Assert.Equal(ReadingStatus.Read, after.Status);
        Assert.True(after.IsFavorite);
        Assert.Equal(4.5m, after.Rating);
    }

    [Theory]
    [InlineData(ReadingStatus.NotStarted)]
    [InlineData(ReadingStatus.Reading)]
    [InlineData(ReadingStatus.NextUp)]
    [InlineData(ReadingStatus.DidNotFinish)]
    public async Task LeavingRead_KeepsData_RejectsChanges_AndReturningRestores(ReadingStatus other)
    {
        var client = await CreateClientAsync($"item_keep_{(int)other}@test.com");
        var added = await CreateRatedFavoriteAsync(client, $"Saklanan {other}");

        (await PutStatus(client, added.Id, other)).EnsureSuccessStatusCode();

        // Favori eklenemez de kaldirilamaz da; puan ve yorum kabul edilmez
        Assert.Equal(HttpStatusCode.Conflict, (await PutFavorite(client, added.Id, true)).StatusCode);
        Assert.Equal(HttpStatusCode.Conflict, (await PutFavorite(client, added.Id, false)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await PutReview(client, added.Id, 1m, "Degisti")).StatusCode);

        var hidden = await GetItemAsync(client, added.Id);
        Assert.True(hidden.IsFavorite);
        Assert.Equal(4.5m, hidden.Rating);
        Assert.Equal("Güzeldi", hidden.Review);

        (await PutStatus(client, added.Id, ReadingStatus.Read)).EnsureSuccessStatusCode();

        var restored = await GetItemAsync(client, added.Id);
        Assert.True(restored.IsFavorite);
        Assert.Equal(4.5m, restored.Rating);
        Assert.Equal("Güzeldi", restored.Review);
    }

    [Fact]
    public async Task FavoriteFilterAndCount_IncludeOnlyReadBooks()
    {
        var client = await CreateClientAsync("item_filter@test.com");
        var read = await CreateRatedFavoriteAsync(client, "Okunan Favori");
        var left = await CreateRatedFavoriteAsync(client, "Pasif Favori");
        (await PutStatus(client, left.Id, ReadingStatus.Reading)).EnsureSuccessStatusCode();

        var favorites = await client.GetFromJsonAsync<PagedResponse<UserBookDto>>("/api/library?isFavorite=true");
        Assert.Equal(1, favorites!.TotalCount);
        Assert.Equal(read.Id, Assert.Single(favorites.Items).Id);

        var others = await client.GetFromJsonAsync<PagedResponse<UserBookDto>>("/api/library?isFavorite=false");
        Assert.Equal(left.Id, Assert.Single(others!.Items).Id);

        var overview = await client.GetFromJsonAsync<OverviewStatisticsDto>("/api/statistics/overview");
        Assert.Equal(1, overview!.FavoriteCount);
    }

    [Fact]
    public async Task RatingSort_IgnoresStoredRatingOfNonReadBooks()
    {
        var client = await CreateClientAsync("item_sort@test.com");
        var low = await CreateRatedFavoriteAsync(client, "Dusuk Puanli", 2m);
        var hidden = await CreateRatedFavoriteAsync(client, "Gizli Yuksek Puan", 5m);
        (await PutStatus(client, hidden.Id, ReadingStatus.NextUp)).EnsureSuccessStatusCode();

        foreach (var direction in new[] { "Desc", "Asc" })
        {
            var page = await client.GetFromJsonAsync<PagedResponse<UserBookDto>>($"/api/library?sortBy=Rating&sortDir={direction}");
            Assert.Equal(new[] { low.Id, hidden.Id }, page!.Items.Select(i => i.Id).ToArray());
        }
    }
}
