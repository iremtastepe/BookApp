using System.Security.Claims;
using BookApp.API.Services;
using BookApp.Application.DTOs.Account;
using BookApp.Application.DTOs.Auth;
using BookApp.Application.Interfaces;
using BookApp.Domain.Exceptions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BookApp.API.Controllers;

// Giris yapmis kullanicinin kendi hesabi: profil bilgisi, kullanici adi/e-posta/sifre degisikligi ve hesap silme.
// Yanlis sifre 400 doner (401 degil): 401 istemcide oturumu kapatir.
[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AccountController : ControllerBase
{
    private readonly IAccountService _accountService;

    public AccountController(IAccountService accountService)
    {
        _accountService = accountService;
    }

    private int GetUserId()
        => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);

    /// <summary>GET /api/Account/me</summary>
    [HttpGet("me")]
    public Task<IActionResult> Me()
        => Run(async () => Ok(await _accountService.GetProfileAsync(GetUserId())));

    /// <summary>PUT /api/Account/username — yeni oturum (token) doner.</summary>
    [HttpPut("username")]
    public Task<IActionResult> ChangeUsername(ChangeUsernameRequest request)
        => Run(async () => Ok(await _accountService.ChangeUsernameAsync(GetUserId(), request)));

    /// <summary>PUT /api/Account/email — mevcut sifreyi ister, yeni oturum (token) doner.</summary>
    [HttpPut("email")]
    [EnableRateLimiting("AccountSecurity")]
    public Task<IActionResult> ChangeEmail(ChangeEmailRequest request)
        => Run(async () => Ok(await _accountService.ChangeEmailAsync(GetUserId(), request)));

    /// <summary>PUT /api/Account/password — diger cihazlardaki oturumlari kapatir, bu cihaz icin yeni oturum doner.</summary>
    [HttpPut("password")]
    [EnableRateLimiting("AccountSecurity")]
    public Task<IActionResult> ChangePassword(ChangePasswordRequest request)
        => Run(async () => Ok(await _accountService.ChangePasswordAsync(GetUserId(), request)));

    /// <summary>
    /// Hesabi kalici olarak siler (kitaplik, notlar, hedefler ve yuklenen kapaklar dahil). Geri alinamaz.
    /// POST /api/Account/delete — govdede sifre tasidigi icin DELETE yerine POST.
    /// </summary>
    [HttpPost("delete")]
    [EnableRateLimiting("AccountSecurity")]
    public Task<IActionResult> Delete(DeleteAccountRequest request, [FromServices] CoverImageStorage storage)
        => Run(async () =>
        {
            var covers = await _accountService.DeleteAccountAsync(GetUserId(), request);
            foreach (var cover in covers)
            {
                storage.Delete(cover);
            }

            return NoContent();
        });

    private async Task<IActionResult> Run(Func<Task<IActionResult>> action)
    {
        try
        {
            return await action();
        }
        catch (AuthException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (KeyNotFoundException)
        {
            // Token gecerli ama hesap artik yok (silinmis): istemci oturumu kapatsin.
            return Unauthorized(new { message = "Hesap bulunamadı. Lütfen tekrar giriş yap." });
        }
    }
}
