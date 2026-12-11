using BookApp.Application.DTOs.Account;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.Interfaces;
using BookApp.Domain.Entities;
using BookApp.Domain.Exceptions;
using BookApp.Infrastructure.Data;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;

namespace BookApp.Infrastructure.Services;

public class AccountService : IAccountService
{
    private readonly UserManager<User> _userManager;
    private readonly AppDbContext _db;
    private readonly JwtTokenFactory _tokens;

    public AccountService(UserManager<User> userManager, AppDbContext db, JwtTokenFactory tokens)
    {
        _userManager = userManager;
        _db = db;
        _tokens = tokens;
    }

    public async Task<AccountProfileDto> GetProfileAsync(int userId)
    {
        var user = await FindAsync(userId);
        return new AccountProfileDto
        {
            UserId = user.Id,
            Username = user.UserName!,
            Email = user.Email!,
            CreatedAt = user.CreatedAt
        };
    }

    public async Task<AuthResponse> ChangeUsernameAsync(int userId, ChangeUsernameRequest request)
    {
        var user = await FindAsync(userId);
        var username = request.Username.Trim();

        if (username != user.UserName)
        {
            Ensure(await _userManager.SetUserNameAsync(user, username));
        }

        return await _tokens.CreateSessionAsync(user);
    }

    public async Task<AuthResponse> ChangeEmailAsync(int userId, ChangeEmailRequest request)
    {
        var user = await FindAsync(userId);
        await EnsurePasswordAsync(user, request.CurrentPassword);

        var email = request.Email.Trim();
        if (!string.Equals(email, user.Email, StringComparison.OrdinalIgnoreCase))
        {
            var owner = await _userManager.FindByEmailAsync(email);
            if (owner != null && owner.Id != user.Id)
                throw new AuthException("Bu e-posta adresi zaten kayıtlı.");
        }

        if (email != user.Email)
        {
            Ensure(await _userManager.SetEmailAsync(user, email));
        }

        return await _tokens.CreateSessionAsync(user);
    }

    public async Task<AuthResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request)
    {
        var user = await FindAsync(userId);

        if (request.NewPassword == request.CurrentPassword)
            throw new AuthException("Yeni şifren mevcut şifrenden farklı olmalı.");

        await EnsurePasswordAsync(user, request.CurrentPassword);
        Ensure(await _userManager.ChangePasswordAsync(user, request.CurrentPassword, request.NewPassword));

        // Sifre degisince guvenlik damgasi yenilenir: diger cihazlardaki oturumlar kapanir, bu cihaz yeni token alir.
        return await _tokens.CreateSessionAsync(user);
    }

    public async Task<IReadOnlyList<string>> DeleteAccountAsync(int userId, DeleteAccountRequest request)
    {
        var user = await FindAsync(userId);
        await EnsurePasswordAsync(user, request.Password);

        var userBooks = await _db.UserBooks
            .Include(ub => ub.Notes)
            .Where(ub => ub.UserId == user.Id)
            .ToListAsync();
        var goals = await _db.ReadingGoals.Where(g => g.UserId == user.Id).ToListAsync();

        // Kullanicinin yukledigi kapak fotograflari: kayitlar silindikten sonra diskten de kaldirilir.
        var covers = userBooks
            .Where(ub => ub.CustomCoverUrl != null)
            .Select(ub => ub.CustomCoverUrl!)
            .ToList();

        // Kitaplik (notlariyla), hedefler ve kullanici ayni SaveChanges ile birlikte silinir: ya hepsi ya hicbiri.
        // Veritabanindaki cascade kurallari da ayni sonucu verir; burada acikca silmek davranisi veritabanindan
        // bagimsiz kilar. Kullanicinin kataloga ekledigi ortak kitaplar kalir, yalnizca "ekleyen" bilgisi bosalir.
        _db.Notes.RemoveRange(userBooks.SelectMany(ub => ub.Notes));
        _db.UserBooks.RemoveRange(userBooks);
        _db.ReadingGoals.RemoveRange(goals);
        Ensure(await _userManager.DeleteAsync(user));

        return covers;
    }

    private async Task<User> FindAsync(int userId)
        => await _userManager.FindByIdAsync(userId.ToString())
           ?? throw new KeyNotFoundException("Hesap bulunamadı.");

    private async Task EnsurePasswordAsync(User user, string password)
    {
        if (!await PasswordGuard.CheckAsync(_userManager, user, password))
            throw new AuthException("Mevcut şifren hatalı.");
    }

    private static void Ensure(IdentityResult result)
    {
        if (!result.Succeeded)
            throw new AuthException(IdentityErrorMessages.ToMessage(result));
    }
}
