namespace BookApp.Application.DTOs.Books;

// GET /api/Books/search-online sonucundaki tek bir kitap.
// Arama hicbir kayit olusturmaz: dis kaynaklardan gelen sonuclar kullanici secene kadar katalaga yazilmaz.
public class BookSearchResultDto
{
    // Her zaman gecerli, ISBN-13'e cevrilmis ISBN. ISBN'siz sonuclar listeye alinmaz
    // (ayni kitabin katalogda cift kayit olmasini engellemek icin).
    public string Isbn { get; set; } = string.Empty;

    public string Title { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }
    public int? PublishedYear { get; set; }
    public int? PageCount { get; set; }
    public string? Genre { get; set; }

    // true: kitap zaten ortak katalogda; BookId dolu. false: dis kaynaktan geldi, secilince
    // GET /api/Books/search-by-isbn ile katalaga alinir.
    public bool InCatalog { get; set; }
    public int? BookId { get; set; }
}
