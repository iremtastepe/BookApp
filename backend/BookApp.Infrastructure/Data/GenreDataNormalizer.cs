using BookApp.Application.Helpers;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace BookApp.Infrastructure.Data;

// Ortak katalogdaki eski tur degerlerini uygulamanin tur listesine cevirir ("fantastik" -> "Fantastik",
// "Literature, Turkish" -> "Roman", karsiligi olmayan -> null). Tur listesi gelmeden once dis servislerden
// ham olarak kaydedilmis degerler icindir; yeni kayitlar zaten listeye gore kaydedilir.
//
// Her acilista calisir ama yalnizca listede OLMAYAN degerlere dokunur: ilk calismadan sonra is yapmaz (idempotent).
public static class GenreDataNormalizer
{
    public static async Task NormalizeCatalogAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var logger = scope.ServiceProvider.GetService<ILoggerFactory>()?.CreateLogger("GenreDataNormalizer");

        var allowed = GenreCatalog.All.ToList();
        var books = await context.Books
            .Where(b => b.Genre != null && !allowed.Contains(b.Genre))
            .ToListAsync();

        if (books.Count == 0)
            return;

        foreach (var book in books)
            book.Genre = GenreCatalog.Normalize(book.Genre);

        await context.SaveChangesAsync();
        logger?.LogInformation("{Count} kitabın türü tür listesine çevrildi.", books.Count);
    }
}
