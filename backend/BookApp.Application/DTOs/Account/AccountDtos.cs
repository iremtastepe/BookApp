using System.ComponentModel.DataAnnotations;

namespace BookApp.Application.DTOs.Account;

// Profil ekraninda gosterilen hesap bilgileri.
public class AccountProfileDto
{
    public int UserId { get; set; }
    public string Username { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class ChangeUsernameRequest
{
    [Required(ErrorMessage = "Kullanıcı adı zorunludur.")]
    [MinLength(3, ErrorMessage = "Kullanıcı adı en az 3 karakter olmalıdır.")]
    [MaxLength(30, ErrorMessage = "Kullanıcı adı en fazla 30 karakter olabilir.")]
    public string Username { get; set; } = string.Empty;
}

// E-posta giris bilgisi oldugu icin degistirmek mevcut sifreyi ister.
public class ChangeEmailRequest
{
    [Required(ErrorMessage = "E-posta adresi zorunludur.")]
    [EmailAddress(ErrorMessage = "Geçerli bir e-posta adresi giriniz.")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Mevcut şifren zorunludur.")]
    public string CurrentPassword { get; set; } = string.Empty;
}

public class ChangePasswordRequest
{
    [Required(ErrorMessage = "Mevcut şifren zorunludur.")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Yeni şifre zorunludur.")]
    [MinLength(6, ErrorMessage = "Yeni şifre en az 6 karakter olmalıdır.")]
    public string NewPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Şifre onayı zorunludur.")]
    [Compare("NewPassword", ErrorMessage = "Şifreler eşleşmiyor.")]
    public string ConfirmPassword { get; set; } = string.Empty;
}

public class DeleteAccountRequest
{
    [Required(ErrorMessage = "Şifren zorunludur.")]
    public string Password { get; set; } = string.Empty;
}
