using BookApp.Application.DTOs.Account;
using BookApp.Application.DTOs.Auth;

namespace BookApp.Application.Interfaces;

// Giris yapmis kullanicinin kendi hesabi uzerindeki islemler.
// Hatali girdi veya yanlis sifrede AuthException, kullanici bulunamazsa KeyNotFoundException firlatir.
public interface IAccountService
{
    Task<AccountProfileDto> GetProfileAsync(int userId);

    // Kullanici adi ve e-posta token icinde de tasindigi icin yeni bir oturum (token) doner.
    Task<AuthResponse> ChangeUsernameAsync(int userId, ChangeUsernameRequest request);
    Task<AuthResponse> ChangeEmailAsync(int userId, ChangeEmailRequest request);

    // Sifre degisince diger cihazlardaki oturumlar kapanir; bu cihaz icin yeni oturum (token) doner.
    Task<AuthResponse> ChangePasswordAsync(int userId, ChangePasswordRequest request);

    // Hesabi ve kullaniciya ait tum kayitlari (kitaplik, notlar, hedefler) kalici olarak siler.
    // Diskten silinmesi gereken kapak fotografi adreslerini doner.
    Task<IReadOnlyList<string>> DeleteAccountAsync(int userId, DeleteAccountRequest request);
}
