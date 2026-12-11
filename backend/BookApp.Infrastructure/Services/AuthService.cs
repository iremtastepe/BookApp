using BookApp.Application.DTOs.Auth;
using BookApp.Application.Interfaces;
using BookApp.Domain.Entities;
using Microsoft.AspNetCore.Identity;

using BookApp.Domain.Exceptions;

namespace BookApp.Infrastructure.Services;

public class AuthService : IAuthService
{
    // Hesap yoksa da sifre yanlissa da ayni mesaj: hangi e-postanin kayitli oldugu disari sizmasin.
    private const string InvalidLoginMessage = "E-posta veya şifre hatalı. Hesabın yoksa aşağıdan kayıt olabilirsin.";

    private readonly UserManager<User> _userManager;
    private readonly JwtTokenFactory _tokens;

    public AuthService(UserManager<User> userManager, JwtTokenFactory tokens)
    {
        _userManager = userManager;
        _tokens = tokens;
    }

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request)
    {
        if (request.Password != request.ConfirmPassword)
            throw new AuthException("Şifreler eşleşmiyor.");

        var existingUser = await _userManager.FindByEmailAsync(request.Email);
        if (existingUser != null)
            throw new AuthException("Bu email zaten kayıtlı.");

        var user = new User
        {
            UserName = request.Username,
            Email = request.Email
        };

        var result = await _userManager.CreateAsync(user, request.Password);
        if (!result.Succeeded)
            throw new AuthException(IdentityErrorMessages.ToMessage(result));

        return await _tokens.CreateSessionAsync(user);
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request)
    {
        var user = await _userManager.FindByEmailAsync(request.Email);
        if (user == null)
            throw new AuthException(InvalidLoginMessage);

        var isPasswordValid = await PasswordGuard.CheckAsync(_userManager, user, request.Password);
        if (!isPasswordValid)
            throw new AuthException(InvalidLoginMessage);

        return await _tokens.CreateSessionAsync(user);
    }
}