using BookApp.Domain.Enums;

namespace BookApp.Domain.Entities;

public class Book
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string? Isbn { get; set; }
    public string? CoverImageUrl { get; set; }
    public string? Description { get; set; }
    public int? PageCount { get; set; }
    public int? PublishedYear { get; set; }
    public string? Genre { get; set; }

    // Kapak bulucunun bu kitap icin en son bos dondugu zaman (UTC). Ayni kitap icin dis servislere
    // her seferinde tekrar gidilmesin diye; kapak bulununca null olur.
    public DateTime? CoverSearchedAt { get; set; }

    // 7.4-C.5: Ortak katalog olusturucu bilgileri
    public int? CreatedByUserId { get; set; }
    public DateTime? CreatedAt { get; set; }
    public BookCreationSource? CreatedSource { get; set; }

    public ICollection<UserBook> UserBooks { get; set; } = new List<UserBook>();
}
