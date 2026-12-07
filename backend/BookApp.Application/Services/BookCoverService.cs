using BookApp.Application.DTOs.Library;
using BookApp.Application.Exceptions;
using BookApp.Application.Interfaces;
using BookApp.Application.Interfaces.ExternalServices;

namespace BookApp.Application.Services;

public interface IBookCoverService
{
    // Kullanicinin kitapligindaki kapaksiz kitaplara dis kaynaklardan kapak arar; bulunan sayisini doner.
    Task<int> FillMissingCoversAsync(int userId, CancellationToken cancellationToken = default);

    // Kullanicinin kendi kapak fotografini ayarlar (url) veya kaldirir (null). Onceki fotografin adresini de doner
    // (cagiran dosyayi silsin diye).
    Task<(UserBookDto Book, string? PreviousUrl)> SetCustomCoverAsync(int userId, int userBookId, string? url);
}

public class BookCoverService : IBookCoverService
{
    // Bir cagrida en fazla bu kadar kitap aranir (dis servis kotasi ve yanit suresi icin).
    public const int FillLimit = 10;

    // Kapagi bulunamayan kitap bu sure gecmeden tekrar aranmaz.
    public static readonly TimeSpan RetryAfter = TimeSpan.FromDays(7);

    private readonly IUserBookRepository _userBookRepository;
    private readonly IBookRepository _bookRepository;
    private readonly IBookCoverFinder _coverFinder;
    private readonly Func<DateTime> _now;

    public BookCoverService(
        IUserBookRepository userBookRepository,
        IBookRepository bookRepository,
        IBookCoverFinder coverFinder,
        Func<DateTime>? now = null)
    {
        _userBookRepository = userBookRepository;
        _bookRepository = bookRepository;
        _coverFinder = coverFinder;
        _now = now ?? (() => DateTime.UtcNow);
    }

    public async Task<int> FillMissingCoversAsync(int userId, CancellationToken cancellationToken = default)
    {
        var now = _now();
        var books = (await _userBookRepository.GetAllByUserIdAsync(userId))
            .Where(ub => ub.CustomCoverUrl is null)
            .Select(ub => ub.Book)
            .Where(book => string.IsNullOrWhiteSpace(book.CoverImageUrl)
                           && (book.CoverSearchedAt is null || book.CoverSearchedAt <= now - RetryAfter))
            .DistinctBy(book => book.Id)
            .Take(FillLimit)
            .ToList();

        var found = 0;
        foreach (var book in books)
        {
            var cover = await _coverFinder.FindCoverAsync(book.Title, book.Author, book.Isbn, cancellationToken);
            if (cover is not null)
            {
                book.CoverImageUrl = cover;
                book.CoverSearchedAt = null;
                found++;
            }
            else
            {
                book.CoverSearchedAt = now;
            }

            await _bookRepository.UpdateAsync(book);
        }

        return found;
    }

    public async Task<(UserBookDto Book, string? PreviousUrl)> SetCustomCoverAsync(int userId, int userBookId, string? url)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId)
                       ?? throw new KeyNotFoundException("Kitap kitaplığınızda bulunamadı.");

        if (userBook.ArchivedAt is not null)
        {
            throw new ArchivedUserBookException("Bu kitap arşivde olduğu için güncellenemez. Önce arşivden geri yükleyin.");
        }

        var previous = userBook.CustomCoverUrl;
        userBook.CustomCoverUrl = url;
        await _userBookRepository.UpdateAsync(userBook);

        return (UserBookService.MapToDto(userBook), previous);
    }
}
