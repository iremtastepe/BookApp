using System.Security.Claims;
using BookApp.API.Services;
using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Application.Exceptions;
using BookApp.Application.Interfaces;
using BookApp.Application.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace BookApp.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class LibraryController : ControllerBase
{
    private readonly IUserBookService _userBookService;

    public LibraryController(IUserBookService userBookService)
    {
        _userBookService = userBookService;
    }

    private int GetUserId() =>
        int.Parse(User.FindFirst(ClaimTypes.NameIdentifier)!.Value);

    [HttpPost]
    public async Task<ActionResult<UserBookDto>> AddToLibrary(AddToLibraryRequest request)
    {
        try
        {
            var result = await _userBookService.AddToLibraryAsync(GetUserId(), request);
            return CreatedAtAction(nameof(GetLibrary), new { id = result.Id }, result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpGet]
    public async Task<ActionResult<PagedResponse<UserBookDto>>> GetLibrary([FromQuery] LibraryQuery query)
    {
        try
        {
            var result = await _userBookService.GetLibraryAsync(GetUserId(), query);
            return Ok(result);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kullanıcının tek bir kitaplık kaydı. Arşivdeki kayıt da okunabilir; başkasının kaydı 404 döner.
    /// GET /api/Library/5
    /// </summary>
    [HttpGet("{id}")]
    public async Task<ActionResult<UserBookDto>> GetById(int id)
    {
        try
        {
            var result = await _userBookService.GetByIdAsync(GetUserId(), id);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/status")]
    public async Task<ActionResult<UserBookDto>> UpdateStatus(int id, UpdateUserBookStatusRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateStatusAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/progress")]
    public async Task<ActionResult<UserBookDto>> UpdateProgress(int id, UpdateProgressRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateProgressAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/review")]
    public async Task<ActionResult<UserBookDto>> UpdateReviewAndRating(int id, UpdateReviewAndRatingRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateReviewAndRatingAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/favorite")]
    public async Task<ActionResult<UserBookDto>> SetFavorite(int id, SetFavoriteRequest request)
    {
        try
        {
            var result = await _userBookService.SetFavoriteAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Yalnızca "Okundu" durumundaki bir kitabın bitiş tarihini sonradan düzeltir, ekler veya bilinmiyor yapar.
    /// PUT /api/Library/5/finished-date
    /// </summary>
    [HttpPut("{id}/finished-date")]
    public async Task<ActionResult<UserBookDto>> UpdateFinishedDate(int id, UpdateFinishedDateRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateFinishedDateAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// 'Okunuyor', 'Okundu' veya 'Yarım bırakıldı' durumundaki bir kitabın başlangıç tarihini düzenler.
    /// PUT /api/Library/5/started-date
    /// </summary>
    [HttpPut("{id}/started-date")]
    public async Task<ActionResult<UserBookDto>> UpdateStartedDate(int id, UpdateStartedDateRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateStartedDateAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kitabı aktif kitaplıktan arşive kaldırır. Yalnızca arşiv tarihi yazılır; okuma durumu, ilerleme, tarihler,
    /// puan, yorum ve favori bilgisi aynen korunur. Zaten arşivdeyse 409 döner.
    /// POST /api/Library/5/archive
    /// </summary>
    [HttpPost("{id}/archive")]
    public async Task<ActionResult<UserBookDto>> Archive(int id)
    {
        try
        {
            var result = await _userBookService.ArchiveAsync(GetUserId(), id);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Arşivdeki bir kitabı aktif kitaplığa geri getirir. Kitap arşivde değilse 409 döner.
    /// POST /api/Library/5/restore
    /// </summary>
    [HttpPost("{id}/restore")]
    public async Task<ActionResult<UserBookDto>> Restore(int id)
    {
        try
        {
            var result = await _userBookService.RestoreAsync(GetUserId(), id);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kullanıcının kendi kütüphanesindeki nüshanın sayfa sayısını günceller veya bilinmiyor (null) yapar.
    /// PUT /api/Library/5/page-count
    /// </summary>
    [HttpPut("{id}/page-count")]
    public async Task<ActionResult<UserBookDto>> UpdatePageCount(int id, UpdateUserBookPageCountRequest request)
    {
        try
        {
            var result = await _userBookService.UpdatePageCountAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kullanıcının bu kitap için seçtiği türü kaydeder veya kaldırır (null: katalogdaki tür geçerli olur).
    /// Yalnızca uygulamanın tür listesindeki türler kabul edilir; ortak katalog değişmez.
    /// PUT /api/Library/5/genre  { "genre": "Romantik" }
    /// </summary>
    [HttpPut("{id}/genre")]
    public async Task<ActionResult<UserBookDto>> UpdateGenre(int id, UpdateUserBookGenreRequest request)
    {
        try
        {
            var result = await _userBookService.UpdateGenreAsync(GetUserId(), id, request);
            return Ok(result);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArchivedUserBookException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (UserBookConcurrencyException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kitaplıktaki kapaksız kitaplar için Google Books / Open Library'de (aynı eserin başka baskıları dahil)
    /// kapak arar. Bir çağrıda en fazla 10 kitap; bulunamayan kitap 7 gün tekrar aranmaz.
    /// POST /api/Library/covers/fill  ->  { "found": 3 }
    /// </summary>
    [HttpPost("covers/fill")]
    [EnableRateLimiting("CoverFill")]
    public async Task<ActionResult> FillMissingCovers([FromServices] IBookCoverService coverService, CancellationToken cancellationToken)
    {
        var found = await coverService.FillMissingCoversAsync(GetUserId(), cancellationToken);
        return Ok(new { found });
    }

    /// <summary>
    /// Kullanıcının kendi kapak fotoğrafını yükler (multipart/form-data, alan adı "file"; JPEG, PNG veya WebP,
    /// en fazla 5 MB). Yalnızca bu kullanıcının kitaplığında görünür; varsa önceki fotoğrafın yerine geçer.
    /// PUT /api/Library/5/cover
    /// </summary>
    [HttpPut("{id}/cover")]
    [EnableRateLimiting("CoverUpload")]
    [RequestSizeLimit(CoverImageStorage.MaxBytes + 1024 * 1024)]
    public async Task<ActionResult<UserBookDto>> UploadCover(
        int id,
        IFormFile? file,
        [FromServices] IBookCoverService coverService,
        [FromServices] CoverImageStorage storage,
        CancellationToken cancellationToken)
    {
        if (file is null)
        {
            return BadRequest(new { message = "Fotoğraf seçilmedi." });
        }

        string url;
        try
        {
            url = await storage.SaveAsync(file, cancellationToken);
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }

        try
        {
            var (book, previous) = await coverService.SetCustomCoverAsync(GetUserId(), id, url);
            storage.Delete(previous);
            return Ok(book);
        }
        catch (Exception ex) when (ex is KeyNotFoundException or ArchivedUserBookException or UserBookConcurrencyException)
        {
            storage.Delete(url);
            return ex is KeyNotFoundException
                ? NotFound(new { message = ex.Message })
                : Conflict(new { message = ex.Message });
        }
    }

    /// <summary>
    /// Kullanıcının kapak fotoğrafını kaldırır; katalog kapağı (varsa) yeniden görünür.
    /// DELETE /api/Library/5/cover
    /// </summary>
    [HttpDelete("{id}/cover")]
    public async Task<ActionResult<UserBookDto>> RemoveCover(
        int id,
        [FromServices] IBookCoverService coverService,
        [FromServices] CoverImageStorage storage)
    {
        try
        {
            var (book, previous) = await coverService.SetCustomCoverAsync(GetUserId(), id, null);
            storage.Delete(previous);
            return Ok(book);
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (Exception ex) when (ex is ArchivedUserBookException or UserBookConcurrencyException)
        {
            return Conflict(new { message = ex.Message });
        }
    }
}
