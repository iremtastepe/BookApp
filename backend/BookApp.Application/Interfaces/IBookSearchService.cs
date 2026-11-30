using BookApp.Application.DTOs.Books;

namespace BookApp.Application.Interfaces;

public interface IBookSearchService
{
    // Once kendi katalogumuzda, sonra dis kaynaklarda baslik/yazar ile arar. Hicbir kayit olusturmaz.
    // Gecersiz arama metninde ArgumentException; hicbir kaynaktan sonuc alinamazsa
    // ExternalServiceUnavailableException firlatir.
    Task<BookSearchResponse> SearchAsync(string? query, CancellationToken cancellationToken = default);
}
