namespace BookApp.Application.DTOs.Books;

public class BookSearchResponse
{
    public List<BookSearchResultDto> Items { get; set; } = new();

    // true: hicbir dis kaynak (Google Books, Open Library) yanit vermedi; Items yalnizca kendi kataloğumuzdan gelir.
    // Frontend bunu "cevrimici arama su an kullanilamiyor" diye gosterebilir.
    public bool ExternalUnavailable { get; set; }
}
