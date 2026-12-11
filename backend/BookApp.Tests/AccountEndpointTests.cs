using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using BookApp.Application.DTOs.Account;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.DTOs.Books;
using BookApp.Domain.Entities;
using BookApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit;

namespace BookApp.Tests;

// Profil ekraninin hesap islemleri: /api/Account (bilgi, kullanici adi, e-posta, sifre, hesap silme).
// Gercek HTTP istekleriyle calisir. Sifre isteyen uclar dakikada 5 istekle sinirli oldugu icin
// her test kendi kullanicisini olusturur.
public class AccountEndpointTests : IClassFixture<CustomWebApplicationFactory>
{
    private const string Password = "Password123!";
    private readonly CustomWebApplicationFactory _factory;

    public AccountEndpointTests(CustomWebApplicationFactory factory)
    {
        _factory = factory;
    }

    private static string NewEmail() => $"hesap{Guid.NewGuid():N}@example.test";

    private async Task<(HttpClient Client, string Email)> CreateUserClientAsync()
    {
        var email = NewEmail();
        var client = _factory.CreateClient();
        var res = await client.PostAsJsonAsync("/api/auth/register", new RegisterRequest
        {
            Username = "u" + Guid.NewGuid().ToString("N")[..10],
            Email = email,
            Password = Password,
            ConfirmPassword = Password
        });
        res.EnsureSuccessStatusCode();
        var auth = await res.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth!.Token);
        return (client, email);
    }

    private static async Task<string> MessageAsync(HttpResponseMessage res)
        => (await res.Content.ReadFromJsonAsync<Dictionary<string, object>>())!["message"].ToString()!;

    [Fact]
    public async Task Me_ReturnsOwnProfile()
    {
        var (client, email) = await CreateUserClientAsync();

        var profile = await client.GetFromJsonAsync<AccountProfileDto>("/api/account/me");

        Assert.Equal(email, profile!.Email);
        Assert.NotEqual(default, profile.CreatedAt);
    }

    [Fact]
    public async Task Me_WithoutToken_Returns401()
    {
        var res = await _factory.CreateClient().GetAsync("/api/account/me");
        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
    }

    [Fact]
    public async Task ChangeUsername_AcceptsTurkishLetters_AndReturnsNewSession()
    {
        var (client, _) = await CreateUserClientAsync();
        var name = "Şule_" + Guid.NewGuid().ToString("N")[..6];

        var res = await client.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest { Username = name });

        res.EnsureSuccessStatusCode();
        var session = await res.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.Equal(name, session!.Username);
        Assert.False(string.IsNullOrEmpty(session.Token));
    }

    [Fact]
    public async Task ChangeUsername_TakenOrInvalid_Returns400WithTurkishMessage()
    {
        var (first, _) = await CreateUserClientAsync();
        var (second, _) = await CreateUserClientAsync();
        var taken = "alinmis" + Guid.NewGuid().ToString("N")[..6];
        (await first.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest { Username = taken })).EnsureSuccessStatusCode();

        var duplicate = await second.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest { Username = taken });
        var withSpace = await second.PutAsJsonAsync("/api/account/username", new ChangeUsernameRequest { Username = "iki kelime" });

        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        Assert.Equal("Bu kullanıcı adı başka biri tarafından kullanılıyor.", await MessageAsync(duplicate));
        Assert.Equal(HttpStatusCode.BadRequest, withSpace.StatusCode);
    }

    [Fact]
    public async Task ChangeEmail_RequiresCorrectPassword_AndUniqueEmail()
    {
        var (client, _) = await CreateUserClientAsync();
        var (_, otherEmail) = await CreateUserClientAsync();
        var newEmail = NewEmail();

        var wrong = await client.PutAsJsonAsync("/api/account/email", new ChangeEmailRequest { Email = newEmail, CurrentPassword = "yanlis" });
        var duplicate = await client.PutAsJsonAsync("/api/account/email", new ChangeEmailRequest { Email = otherEmail, CurrentPassword = Password });
        var ok = await client.PutAsJsonAsync("/api/account/email", new ChangeEmailRequest { Email = newEmail, CurrentPassword = Password });

        // Yanlis sifre 400 olmali: 401 istemcide oturumu kapatir.
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        Assert.Equal("Mevcut şifren hatalı.", await MessageAsync(wrong));
        Assert.Equal(HttpStatusCode.BadRequest, duplicate.StatusCode);
        ok.EnsureSuccessStatusCode();

        var login = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = newEmail, Password = Password });
        login.EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task ChangePassword_OldPasswordAndOldTokensStopWorking()
    {
        var (client, email) = await CreateUserClientAsync();
        // Ayni hesabin "baska cihazdaki" oturumu.
        var otherDevice = _factory.CreateClient();
        var otherLogin = await otherDevice.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = Password });
        otherDevice.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", (await otherLogin.Content.ReadFromJsonAsync<AuthResponse>())!.Token);

        var wrong = await client.PutAsJsonAsync("/api/account/password",
            new ChangePasswordRequest { CurrentPassword = "yanlis", NewPassword = "YeniSifre1", ConfirmPassword = "YeniSifre1" });
        var ok = await client.PutAsJsonAsync("/api/account/password",
            new ChangePasswordRequest { CurrentPassword = Password, NewPassword = "YeniSifre1", ConfirmPassword = "YeniSifre1" });

        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);
        Assert.Equal(HttpStatusCode.OK, ok.StatusCode);

        // Eski token'lar (bu cihaz dahil) artik gecersiz; donen yeni token calisir.
        Assert.Equal(HttpStatusCode.Unauthorized, (await otherDevice.GetAsync("/api/account/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/account/me")).StatusCode);
        var session = await ok.Content.ReadFromJsonAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", session!.Token);
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/account/me")).StatusCode);

        var anon = _factory.CreateClient();
        var oldLogin = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = Password });
        var newLogin = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = "YeniSifre1" });
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
        newLogin.EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Login_FiveWrongPasswords_LocksAccountEvenForCorrectPassword()
    {
        var (_, email) = await CreateUserClientAsync();
        var anon = _factory.CreateClient();

        for (var i = 0; i < 4; i++)
        {
            var wrong = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = "yanlis" });
            Assert.Equal("E-posta veya şifre hatalı. Hesabın yoksa aşağıdan kayıt olabilirsin.", await MessageAsync(wrong));
        }

        var fifth = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = "yanlis" });
        var correct = await anon.PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = Password });

        Assert.Equal(HttpStatusCode.Unauthorized, fifth.StatusCode);
        Assert.Contains("Çok fazla hatalı deneme", await MessageAsync(fifth));
        Assert.Equal(HttpStatusCode.Unauthorized, correct.StatusCode);
        Assert.Contains("Çok fazla hatalı deneme", await MessageAsync(correct));
    }

    [Fact]
    public async Task Login_UnknownEmail_SameMessageAsWrongPassword()
    {
        var res = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login",
            new LoginRequest { Email = NewEmail(), Password = Password });

        Assert.Equal(HttpStatusCode.Unauthorized, res.StatusCode);
        Assert.Equal("E-posta veya şifre hatalı. Hesabın yoksa aşağıdan kayıt olabilirsin.", await MessageAsync(res));
    }

    [Fact]
    public async Task DeleteAccount_RemovesUserAndAllOwnRecords_KeepsCatalogBook()
    {
        var (client, email) = await CreateUserClientAsync();
        var bookRes = await client.PostAsJsonAsync("/api/books", new CreateBookRequest
        {
            Title = "Silinecek hesap kitabi " + Guid.NewGuid().ToString("N"),
            Author = "Yazar",
            PageCount = 120
        });
        bookRes.EnsureSuccessStatusCode();
        var book = await bookRes.Content.ReadFromJsonAsync<BookResponse>();
        (await client.PostAsJsonAsync("/api/library", new { bookId = book!.Id })).EnsureSuccessStatusCode();
        (await client.PutAsJsonAsync("/api/readinggoals/2026", new { targetBooks = 12 })).EnsureSuccessStatusCode();

        int userId;
        using (var scope = _factory.Services.CreateScope())
        {
            var users = scope.ServiceProvider.GetRequiredService<UserManager<User>>();
            userId = (await users.FindByEmailAsync(email))!.Id;
        }

        var wrong = await client.PostAsJsonAsync("/api/account/delete", new DeleteAccountRequest { Password = "yanlis" });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);

        var ok = await client.PostAsJsonAsync("/api/account/delete", new DeleteAccountRequest { Password = Password });
        Assert.Equal(HttpStatusCode.NoContent, ok.StatusCode);

        using (var scope = _factory.Services.CreateScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            Assert.False(await db.Users.AnyAsync(u => u.Id == userId));
            Assert.False(await db.UserBooks.AnyAsync(ub => ub.UserId == userId));
            Assert.False(await db.ReadingGoals.AnyAsync(g => g.UserId == userId));
            Assert.True(await db.Books.AnyAsync(b => b.Id == book.Id));
        }

        // Ayni token artik gecersiz bir hesaba ait: 401 (istemci oturumu kapatir).
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/account/me")).StatusCode);
        var login = await _factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest { Email = email, Password = Password });
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
    }
}
