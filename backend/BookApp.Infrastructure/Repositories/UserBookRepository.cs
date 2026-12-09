using BookApp.Application.DTOs.Library;
using BookApp.Application.Exceptions;
using BookApp.Application.Interfaces;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using BookApp.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace BookApp.Infrastructure.Repositories;

public class UserBookRepository : IUserBookRepository
{
    private readonly AppDbContext _context;

    // 7.4-C.2 (R5): UserId ve BookId benzersizlik indeksi.
    private const string UserBookUniqueIndexName = "IX_UserBooks_UserId_BookId";

    public UserBookRepository(AppDbContext context)
    {
        _context = context;
    }

    public Task<bool> ExistsAsync(int userId, int bookId)
        => _context.UserBooks.AnyAsync(ub => ub.UserId == userId && ub.BookId == bookId);

    public async Task<UserBook> AddAsync(UserBook userBook)
    {
        _context.UserBooks.Add(userBook);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when (IsUserBookUniqueViolation(ex))
        {
            // Başarısız ekleme işlemini EF Core takibinden çıkar.
            _context.Entry(userBook).State = EntityState.Detached;

            // Controller mevcut InvalidOperationException yakalama bloğuyla
            // bu hatayı HTTP 409 Conflict olarak karşılayacak.
            throw new UserBookAlreadyExistsException(ex);
        }

        return userBook;
    }

    // Yalnızca ilgili benzersizlik indeksi için PostgreSQL 23505 hatasını yakala.
    // Diğer veritabanı hatalarını değiştirme.
    private static bool IsUserBookUniqueViolation(DbUpdateException ex)
        => ex.InnerException is Npgsql.PostgresException pg
           && pg.SqlState == Npgsql.PostgresErrorCodes.UniqueViolation
           && pg.ConstraintName == UserBookUniqueIndexName;

    public Task<UserBook?> GetByIdWithBookAsync(int id, int userId)
        => _context.UserBooks
            .Include(ub => ub.Book)
            .FirstOrDefaultAsync(ub => ub.Id == id && ub.UserId == userId);

    public Task<List<UserBook>> GetAllByUserIdAsync(int userId)
        => _context.UserBooks
            .Include(ub => ub.Book)
            .Where(ub => ub.UserId == userId)
            .OrderByDescending(ub => ub.AddedAt)
            .ToListAsync();

    public async Task<(List<UserBook> Items, int TotalCount)> GetPagedByUserIdAsync(int userId, LibraryQuery query)
    {
        // Sorgu HER ZAMAN kullanıcının kendi kayıtlarıyla başlar; sonraki filtreler bunun üstüne eklenir.
        // Böylece hiçbir filtre kombinasyonu başkasının kitaplığını getiremez.
        var userBooks = _context.UserBooks
            .AsNoTracking() // sadece okuyoruz, EF'in değişiklik takibine gerek yok
            .Include(ub => ub.Book)
            .Where(ub => ub.UserId == userId);

        // Arama: GET /api/Books ile aynı yöntem (ILike = Postgres'te büyük/küçük harf duyarsız LIKE)
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var pattern = $"%{query.Search.Trim()}%";
            userBooks = userBooks.Where(ub =>
                EF.Functions.ILike(ub.Book.Title, pattern) ||
                EF.Functions.ILike(ub.Book.Author, pattern));
        }

        // Durum filtresi: liste doluysa "bu durumlardan herhangi biri" (SQL'de IN / ANY)
        if (query.Status.Count > 0)
        {
            var statuses = query.Status;
            userBooks = userBooks.Where(ub => statuses.Contains(ub.Status));
        }

        if (query.IsFavorite.HasValue)
        {
            var isFavorite = query.IsFavorite.Value;
            // Favori yalnızca "Read" durumunda geçerlidir; başka durumda saklanan işaret favori sayılmaz.
            userBooks = userBooks.Where(ub => (ub.IsFavorite && ub.Status == ReadingStatus.Read) == isFavorite);
        }

        if (query.MissingGenre)
        {
            // Gecerli tur = kullanicinin secimi, yoksa katalogdaki tur (StatisticsRepository ile ayni kural)
            userBooks = userBooks.Where(ub => (ub.Genre ?? ub.Book.Genre) == null || (ub.Genre ?? ub.Book.Genre)!.Trim() == "");
        }

        // 7.1: Arşiv filtresi. Varsayılan (Archived = false) yalnızca aktif kitaplığı, true ise yalnızca arşivi getirir.
        // CountAsync'ten ÖNCE uygulanır; böylece totalCount da aynı filtreyle hesaplanır.
        // Yalnızca bu liste sorgusuna eklendi: ExistsAsync, GetByIdWithBookAsync ve istatistik sorguları arşivlileri görmeye devam eder.
        userBooks = query.Archived
            ? userBooks.Where(ub => ub.ArchivedAt != null)
            : userBooks.Where(ub => ub.ArchivedAt == null);

        // Toplam sayı, sayfalamadan ÖNCE hesaplanır: "bu filtreyle toplam kaç kitap var?"
        var total = await userBooks.CountAsync();

        var isDesc = query.SortDir == LibrarySortDirection.Desc;

        IOrderedQueryable<UserBook> ordered = query.SortBy switch
        {
            LibrarySortBy.Title => isDesc
                ? userBooks.OrderByDescending(ub =>
                    EF.Functions.Collate(ub.Book.Title, "tr-x-icu"))
                : userBooks.OrderBy(ub =>
                    EF.Functions.Collate(ub.Book.Title, "tr-x-icu")),

            // PostgreSQL'de NULL'lar artan sıralamada sonda, azalanda başta gelir.
            // Puansız kitapların her iki yönde de sonda kalması için önce "puanı boş mu?" diye sıralarız
            // (false < true olduğu için puanı olanlar öne geçer), sonra puana göre.
            // Puan da yalnızca "Read" durumunda geçerlidir: diğer kitaplar puansız gibi sıralanır.
            LibrarySortBy.Rating => isDesc
                ? userBooks.OrderBy(ub => ub.Status != ReadingStatus.Read || ub.Rating == null)
                    .ThenByDescending(ub => ub.Status == ReadingStatus.Read ? ub.Rating : null)
                : userBooks.OrderBy(ub => ub.Status != ReadingStatus.Read || ub.Rating == null)
                    .ThenBy(ub => ub.Status == ReadingStatus.Read ? ub.Rating : null),

            _ => isDesc
                ? userBooks.OrderByDescending(ub => ub.AddedAt)
                : userBooks.OrderBy(ub => ub.AddedAt)
        };

        // İkinci ölçüt olarak Id: aynı puana/ada/tarihe sahip kayıtların sırası her istekte aynı kalır,
        // yoksa sayfalar arasında bir kitap iki kez çıkabilir veya hiç çıkmayabilir.
        var items = await ordered
            .ThenBy(ub => ub.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync();

        return (items, total);
    }

    public async Task UpdateAsync(UserBook userBook)
    {
        var entry = _context.Entry(userBook);
        if (entry.State == EntityState.Detached)
        {
            throw new InvalidOperationException("Detached nesneler doğrudan güncellenemez. Güncelleme için izlenen (tracked) entity kullanılmalıdır.");
        }

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateConcurrencyException ex)
        {
            entry.State = EntityState.Detached;
            throw new UserBookConcurrencyException(ex);
        }
    }

    public Task<int> GetReadBooksCountByYearAsync(int userId, int year)
        => _context.UserBooks
            .Where(ub => ub.UserId == userId && ub.Status == BookApp.Domain.Enums.ReadingStatus.Read && ub.FinishedYear == year)
            .CountAsync();

    public Task<int> GetTotalReadBooksCountAsync(int userId)
        => _context.UserBooks
            .Where(ub => ub.UserId == userId && ub.Status == BookApp.Domain.Enums.ReadingStatus.Read)
            .CountAsync();

    public async Task<(List<UserBook> Items, int TotalCount)> GetMonthlyReadBooksPagedAsync(int userId, int year, int month, int page, int pageSize)
    {
        var query = _context.UserBooks
            .AsNoTracking()
            .Include(ub => ub.Book)
            .Where(ub => ub.UserId == userId && ub.Status == BookApp.Domain.Enums.ReadingStatus.Read && ub.FinishedYear == year && ub.FinishedMonth == month);

        var total = await query.CountAsync();

        var items = await query
            .OrderBy(ub => ub.FinishedDay == null) // günü olanlar önce gelsin (false < true)
            .ThenByDescending(ub => ub.FinishedDay)
            .ThenByDescending(ub => ub.Id)
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (items, total);
    }
}
