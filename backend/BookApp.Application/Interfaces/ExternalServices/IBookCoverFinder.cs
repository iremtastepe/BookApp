namespace BookApp.Application.Interfaces.ExternalServices;

// Kapagi olmayan bir kitap icin dis kaynaklarda kapak arar (ayni ISBN veya ayni eserin baska baskisi).
// En iyi cabadir: bulamazsa veya servisler yanit vermezse null doner, hata firlatmaz.
public interface IBookCoverFinder
{
    Task<string?> FindCoverAsync(string title, string author, string? isbn, CancellationToken cancellationToken = default);

    // Istemcinin gonderdigi kapak onerisini (arama sonucunda gordugu kapak) dogrular. Yalnizca Google Books ve
    // Open Library kapak adresleri kabul edilir; Open Library kapaginin gercekten var oldugu kontrol edilir.
    // Kabul edilirse saklanacak adresi, edilmezse null doner.
    Task<string?> VerifyCoverAsync(string url, CancellationToken cancellationToken = default);
}
