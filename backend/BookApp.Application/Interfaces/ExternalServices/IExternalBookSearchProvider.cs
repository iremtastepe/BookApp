using BookApp.Application.DTOs.External;

namespace BookApp.Application.Interfaces.ExternalServices;

// Dis bir kaynakta (Google Books, Open Library) baslik/yazar ile kitap arar.
// ISBN ile tek kitap arayan IBookLookupService'ten ayri tutuldu: o arayuz ve ISBN akisi degismez.
public interface IExternalBookSearchProvider
{
    // Servise ulasilamazsa veya bozuk yanit gelirse ExternalServiceUnavailableException firlatir.
    // Sonuc bulunamazsa bos liste dondurur. ISBN'i olmayan sonuclarin Isbn alani null olabilir.
    Task<List<ExternalBookDto>> SearchAsync(string query, int maxResults, CancellationToken cancellationToken = default);
}
