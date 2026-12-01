using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BookApp.Tests;

public class LibraryStartedDateEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private readonly CustomWebApplicationFactory _factory;

    public LibraryStartedDateEndpointTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private async Task<(HttpClient Client, User User, string Token)> CreateUserAsync(string email, string password)
    {
        using var scope = _factory.Services.CreateScope();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<User>>();

        var user = await userManager.FindByEmailAsync(email);
        if (user == null)
        {
            user = new User { UserName = email.Split('@')[0], Email = email };
            var createResult = await userManager.CreateAsync(user, password);
            if (!createResult.Succeeded)
            {
                throw new Exception("Test kullanıcısı oluşturulamadı: " + string.Join(", ", createResult.Errors.Select(e => e.Description)));
            }
        }

        var client = _factory.CreateClient();
        var loginResponse = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest
        {
            Email = email,
            Password = password
        });

        loginResponse.EnsureSuccessStatusCode();
        var authResult = await loginResponse.Content.ReadFromJsonAsync<AuthResponse>();

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", authResult!.Token);
        return (client, user, authResult.Token);
    }

    [Fact]
    public async Task PutStartedDate_WithoutToken_Returns401Unauthorized()
    {
        var client = _factory.CreateClient();

        var response = await client.PutAsJsonAsync("/api/library/1/started-date", new UpdateStartedDateRequest
        {
            StartedDate = new CompletionDateDto { Year = 2024, Month = 1, Day = 1 }
        });

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_OtherUsersBook_Returns404NotFound()
    {
        var (clientUser1, _, _) = await CreateUserAsync("user1_sd@test.com", "Password123!");
        var (clientUser2, _, _) = await CreateUserAsync("user2_sd@test.com", "Password123!");

        // User1 bir kitap ekler
        var createBookResponse = await clientUser1.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = "User1 Book",
            Author = "Author 1",
            PageCount = 200
        });
        createBookResponse.EnsureSuccessStatusCode();
        var book = await createBookResponse.Content.ReadFromJsonAsync<BookResponse>();

        var addLibResponse = await clientUser1.PostAsJsonAsync("/api/library", new AddToLibraryRequest
        {
            BookId = book!.Id
        });
        addLibResponse.EnsureSuccessStatusCode();
        var userBook = await addLibResponse.Content.ReadFromJsonAsync<UserBookDto>();

        // User2, User1'in kitabına başlangıç tarihi eklemeye çalışır -> 404
        var putResponse = await clientUser2.PutAsJsonAsync($"/api/library/{userBook!.Id}/started-date", new UpdateStartedDateRequest
        {
            StartedDate = new CompletionDateDto { Year = 2024, Month = 1, Day = 1 }
        });

        Assert.Equal(HttpStatusCode.NotFound, putResponse.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_NotStartedStatus_Returns400BadRequest()
    {
        var (client, _, _) = await CreateUserAsync("user_notstarted@test.com", "Password123!");

        var createBookResponse = await client.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = "NotStarted Book",
            Author = "Author",
            PageCount = 150
        });
        createBookResponse.EnsureSuccessStatusCode();
        var book = await createBookResponse.Content.ReadFromJsonAsync<BookResponse>();

        var addLibResponse = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id });
        addLibResponse.EnsureSuccessStatusCode();
        var userBook = await addLibResponse.Content.ReadFromJsonAsync<UserBookDto>();

        // Kitap NotStarted iken started-date gönderilirse 400 döner
        var putResponse = await client.PutAsJsonAsync($"/api/library/{userBook!.Id}/started-date", new UpdateStartedDateRequest
        {
            StartedDate = new CompletionDateDto { Year = 2024, Month = 1, Day = 1 }
        });

        Assert.Equal(HttpStatusCode.BadRequest, putResponse.StatusCode);
        var err = await putResponse.Content.ReadAsStringAsync();
        Assert.Contains("Yalnızca 'Okunuyor', 'Okundu' veya 'Yarım bırakıldı'", err);
    }

    [Fact]
    public async Task PutStartedDate_ReadingStatus_ValidDate_Returns200Ok()
    {
        var (client, _, _) = await CreateUserAsync("user_reading@test.com", "Password123!");

        var createBookResponse = await client.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = "Reading Book",
            Author = "Author",
            PageCount = 150
        });
        createBookResponse.EnsureSuccessStatusCode();
        var book = await createBookResponse.Content.ReadFromJsonAsync<BookResponse>();

        var addLibResponse = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id });
        addLibResponse.EnsureSuccessStatusCode();
        var userBook = await addLibResponse.Content.ReadFromJsonAsync<UserBookDto>();

        // Durumu Reading yapalım (sayfa ilerleterek)
        var progResponse = await client.PutAsJsonAsync($"/api/library/{userBook!.Id}/progress", new UpdateProgressRequest { CurrentPage = 20 });
        progResponse.EnsureSuccessStatusCode();

        // Başlangıç tarihini düzenleyelim
        var putResponse = await client.PutAsJsonAsync($"/api/library/{userBook.Id}/started-date", new UpdateStartedDateRequest
        {
            StartedDate = new CompletionDateDto { Year = 2024, Month = 3, Day = 15 }
        });

        Assert.Equal(HttpStatusCode.OK, putResponse.StatusCode);
        var updated = await putResponse.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.NotNull(updated);
        Assert.Equal(new DateOnly(2024, 3, 15), updated.StartedDate);
    }

    // Yardımcı: kullanıcı + kitap oluşturur, istenen duruma getirir.
    private async Task<(HttpClient Client, int Id)> CreateBookWithStatusAsync(string email, ReadingStatus status, CompletionDateDto? finished = null)
    {
        var (client, _, _) = await CreateUserAsync(email, "Password123!");

        var createBookResponse = await client.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = "Book " + email,
            Author = "Author",
            PageCount = 150
        });
        createBookResponse.EnsureSuccessStatusCode();
        var book = await createBookResponse.Content.ReadFromJsonAsync<BookResponse>();

        var addLibResponse = await client.PostAsJsonAsync("/api/library", new AddToLibraryRequest { BookId = book!.Id });
        addLibResponse.EnsureSuccessStatusCode();
        var userBook = await addLibResponse.Content.ReadFromJsonAsync<UserBookDto>();

        var statusResponse = await client.PutAsJsonAsync($"/api/library/{userBook!.Id}/status", new UpdateUserBookStatusRequest
        {
            Status = status,
            FinishedDate = finished
        });
        statusResponse.EnsureSuccessStatusCode();
        return (client, userBook.Id);
    }

    private static Task<HttpResponseMessage> PutStarted(HttpClient client, int id, UpdateStartedDateRequest body)
        => client.PutAsJsonAsync($"/api/library/{id}/started-date", body);

    [Fact]
    public async Task PutStartedDate_YearOnly_WritesComponentsAndLeavesStartedAtNull()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_yearonly@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022 } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Equal(2022, dto!.StartedYear);
        Assert.Null(dto.StartedMonth);
        Assert.Null(dto.StartedDay);
        Assert.Null(dto.StartedAt);
        Assert.Null(dto.StartedDate);
    }

    [Fact]
    public async Task PutStartedDate_MonthYear_WritesComponentsAndLeavesStartedAtNull()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_monthyear@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Month = 5 } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Equal(2022, dto!.StartedYear);
        Assert.Equal(5, dto.StartedMonth);
        Assert.Null(dto.StartedDay);
        Assert.Null(dto.StartedAt);
    }

    [Fact]
    public async Task PutStartedDate_FullDate_DualWritesStartedAtAndComponents()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_full@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Month = 5, Day = 17 } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Equal((2022, 5, 17), (dto!.StartedYear!.Value, dto.StartedMonth!.Value, dto.StartedDay!.Value));
        Assert.Equal(new DateTime(2022, 5, 17, 0, 0, 0, DateTimeKind.Utc), dto.StartedAt);
        Assert.Equal(new DateOnly(2022, 5, 17), dto.StartedDate);
    }

    [Fact]
    public async Task PutStartedDate_PartialAfterFull_ClearsStartedAt()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_partialafterfull@test.com", ReadingStatus.Reading);

        await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Month = 5, Day = 17 } });
        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2021, Month = 3 } });

        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Equal(2021, dto!.StartedYear);
        Assert.Equal(3, dto.StartedMonth);
        Assert.Null(dto.StartedDay);
        Assert.Null(dto.StartedAt);
    }

    [Fact]
    public async Task PutStartedDate_Unknown_ClearsEverything()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_unknown@test.com", ReadingStatus.Reading);

        await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Month = 5, Day = 17 } });
        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDateUnknown = true });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Null(dto!.StartedYear);
        Assert.Null(dto.StartedMonth);
        Assert.Null(dto.StartedDay);
        Assert.Null(dto.StartedAt);
        Assert.Null(dto.StartedDate);
    }

    [Fact]
    public async Task PutStartedDate_DateAndUnknownTogether_Returns400()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_both@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest
        {
            StartedDate = new CompletionDateDto { Year = 2022 },
            StartedDateUnknown = true
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_UnknownFalseWithoutDate_Returns400()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_unknownfalse@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDateUnknown = false });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_DayWithoutMonth_Returns400()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_daynomonth@test.com", ReadingStatus.Reading);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Day = 4 } });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_NotStarted_UnknownAlsoRejected()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_notstarted_unknown@test.com", ReadingStatus.NotStarted);

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDateUnknown = true });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_ReadBook_StartYearAfterFinishYear_Returns400()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_read_conflict@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2023 });

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2024 } });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_ReadBook_SameYearAsFinishMonth_IsNotAConflict()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_read_ok@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2023, Month = 5 });

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2023 } });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_ReadBook_LaterMonthInSameYear_Returns400()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_read_month@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2023, Month = 5 });

        var response = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2023, Month = 6 } });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task UpdateFinishedDate_BeforePartialStart_Returns400_ButSameYearIsOk()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_fin_after_partial@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2024 });
        var startResponse = await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2024 } });
        Assert.Equal(HttpStatusCode.OK, startResponse.StatusCode);

        // Bitiş 2023 < başlangıç 2024 -> kesin çelişki
        var bad = await client.PutAsJsonAsync($"/api/library/{id}/finished-date", new UpdateFinishedDateRequest
        {
            FinishedDate = new CompletionDateDto { Year = 2023 }
        });
        Assert.Equal(HttpStatusCode.BadRequest, bad.StatusCode);

        // Bitiş Mayıs 2024, başlangıç 2024 (yalnızca yıl) -> çelişki değil
        var ok = await client.PutAsJsonAsync($"/api/library/{id}/finished-date", new UpdateFinishedDateRequest
        {
            FinishedDate = new CompletionDateDto { Year = 2024, Month = 5 }
        });
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);
    }

    [Fact]
    public async Task StatusChange_ToNextUp_ClearsAllStartedComponents()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_reset@test.com", ReadingStatus.Reading);
        await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022, Month = 5 } });

        var response = await client.PutAsJsonAsync($"/api/library/{id}/status", new UpdateUserBookStatusRequest { Status = ReadingStatus.NextUp });

        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Null(dto!.StartedYear);
        Assert.Null(dto.StartedMonth);
        Assert.Null(dto.StartedDay);
        Assert.Null(dto.StartedAt);
    }

    [Fact]
    public async Task StatusChange_NextUpToReading_AssignsRealTodayComponentsAndStartedAt()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_nextup_reading@test.com", ReadingStatus.NextUp);

        var response = await client.PutAsJsonAsync($"/api/library/{id}/status", new UpdateUserBookStatusRequest { Status = ReadingStatus.Reading });

        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        var today = DateTime.UtcNow.Date;
        Assert.NotNull(dto!.StartedAt);
        Assert.Equal(dto.StartedAt!.Value.ToUniversalTime().Year, dto.StartedYear);
        Assert.Equal(dto.StartedAt.Value.ToUniversalTime().Month, dto.StartedMonth);
        Assert.Equal(dto.StartedAt.Value.ToUniversalTime().Day, dto.StartedDay);
        Assert.True(Math.Abs((dto.StartedAt.Value.ToUniversalTime().Date - today).TotalDays) <= 1);
    }

    [Fact]
    public async Task StatusChange_ReadToReading_KeepsPartialStartAndDoesNotInventOne()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_read_reading@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2023 });
        await PutStarted(client, id, new UpdateStartedDateRequest { StartedDate = new CompletionDateDto { Year = 2022 } });

        var response = await client.PutAsJsonAsync($"/api/library/{id}/status", new UpdateUserBookStatusRequest { Status = ReadingStatus.Reading });

        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Equal(2022, dto!.StartedYear);
        Assert.Null(dto.StartedMonth);
        Assert.Null(dto.StartedAt);
    }

    [Fact]
    public async Task StatusChange_ReadWithoutStart_ToReading_StartStaysUnknown()
    {
        var (client, id) = await CreateBookWithStatusAsync("sd_unknown_reading@test.com", ReadingStatus.Read, new CompletionDateDto { Year = 2023 });

        var response = await client.PutAsJsonAsync($"/api/library/{id}/status", new UpdateUserBookStatusRequest { Status = ReadingStatus.Reading });

        var dto = await response.Content.ReadFromJsonAsync<UserBookDto>();
        Assert.Null(dto!.StartedYear);
        Assert.Null(dto.StartedAt);
    }

    [Fact]
    public async Task PutStartedDate_EmptyBody_Returns400BadRequest()
    {
        var (client, _, _) = await CreateUserAsync("user_emptybody@test.com", "Password123!");

        // {} boş JSON gövdesi
        var content = new StringContent("{}", System.Text.Encoding.UTF8, "application/json");
        var putResponse = await client.PutAsync("/api/library/1/started-date", content);

        Assert.Equal(HttpStatusCode.BadRequest, putResponse.StatusCode);
    }

    [Fact]
    public async Task PutStartedDate_NullStartedDate_Returns400BadRequest()
    {
        var (client, _, _) = await CreateUserAsync("user_nulldate@test.com", "Password123!");

        // {"startedDate": null} gövdesi
        var content = new StringContent("{\"startedDate\": null}", System.Text.Encoding.UTF8, "application/json");
        var putResponse = await client.PutAsync("/api/library/1/started-date", content);

        Assert.Equal(HttpStatusCode.BadRequest, putResponse.StatusCode);
    }
}
