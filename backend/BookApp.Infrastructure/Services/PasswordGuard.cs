using BookApp.Domain.Entities;
using BookApp.Domain.Exceptions;
using Microsoft.AspNetCore.Identity;

namespace BookApp.Infrastructure.Services;

// Sifre dogrulamasi + hesap kilitleme: her hatali deneme sayilir, ust uste 5 hatada hesap 5 dakika kilitlenir
// (Program.cs, Lockout ayarlari). Dogru sifre sayaci sifirlar.
public static class PasswordGuard
{
    public const string LockedMessage = "Çok fazla hatalı deneme yapıldı. Lütfen birkaç dakika sonra tekrar dene.";

    // Sifre dogruysa true. Hesap kilitliyse sifreye bakmadan AuthException firlatir.
    public static async Task<bool> CheckAsync(UserManager<User> users, User user, string password)
    {
        if (await users.IsLockedOutAsync(user))
            throw new AuthException(LockedMessage);

        if (await users.CheckPasswordAsync(user, password))
        {
            await users.ResetAccessFailedCountAsync(user);
            return true;
        }

        await users.AccessFailedAsync(user);
        if (await users.IsLockedOutAsync(user))
            throw new AuthException(LockedMessage);
        return false;
    }
}
