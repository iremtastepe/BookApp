using Microsoft.AspNetCore.Identity;

namespace BookApp.Infrastructure.Services;

// Identity'nin Ingilizce hata aciklamalarini kullaniciya gosterilecek Turkce mesajlara cevirir.
public static class IdentityErrorMessages
{
    public static string ToMessage(IdentityResult result)
        => string.Join(" ", result.Errors.Select(Translate).Distinct());

    private static string Translate(IdentityError error) => error.Code switch
    {
        "DuplicateUserName" => "Bu kullanıcı adı başka biri tarafından kullanılıyor.",
        "InvalidUserName" => "Kullanıcı adında yalnızca harf, rakam ve - . _ @ + karakterleri kullanılabilir; boşluk olamaz.",
        "DuplicateEmail" => "Bu e-posta adresi zaten kayıtlı.",
        "InvalidEmail" => "Geçerli bir e-posta adresi giriniz.",
        "PasswordMismatch" => "Mevcut şifren hatalı.",
        "PasswordTooShort" => "Şifre en az 6 karakter olmalıdır.",
        "ConcurrencyFailure" => "Hesabın başka bir yerde güncellendi. Lütfen tekrar dene.",
        _ => error.Description
    };
}
