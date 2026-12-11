using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using BookApp.Application.DTOs.Auth;
using BookApp.Domain.Entities;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace BookApp.Infrastructure.Services;

// Kullanici icin JWT uretir ve oturum yanitini hazirlar (giris, kayit ve hesap degisikliklerinde ortak).
// Token, kullanicinin guvenlik damgasini (SecurityStamp) tasir; sifre, e-posta veya kullanici adi degisince
// damga yenilenir ve eski token'lar her istekte yapilan kontrolde (Program.cs, OnTokenValidated) reddedilir.
public class JwtTokenFactory
{
    public const string StampClaim = "stamp";

    private readonly UserManager<User> _userManager;
    private readonly IConfiguration _config;

    public JwtTokenFactory(UserManager<User> userManager, IConfiguration config)
    {
        _userManager = userManager;
        _config = config;
    }

    public async Task<AuthResponse> CreateSessionAsync(User user)
    {
        return new AuthResponse
        {
            UserId = user.Id,
            Username = user.UserName!,
            Email = user.Email!,
            Token = await CreateTokenAsync(user)
        };
    }

    private async Task<string> CreateTokenAsync(User user)
    {
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, user.Id.ToString()),
            new(ClaimTypes.Name, user.UserName!),
            new(ClaimTypes.Email, user.Email!),
            new(StampClaim, user.SecurityStamp ?? string.Empty)
        };

        var roles = await _userManager.GetRolesAsync(user);
        foreach (var role in roles)
        {
            claims.Add(new Claim(ClaimTypes.Role, role));
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_config["Jwt:Key"]!));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(double.Parse(_config["Jwt:ExpireMinutes"]!)),
            signingCredentials: creds);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
