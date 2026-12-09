using BookApp.Application.Helpers;
using BookApp.Domain.Enums;

namespace BookApp.Application.DTOs.Library;

public class UserBookDto
{
    public int Id { get; set; }            // UserBook Id'si
    public int BookId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public string? CoverImageUrl { get; set; }     // kullanicinin fotografi varsa o, yoksa katalog kapagi
    public bool HasCustomCover { get; set; }        // kapak kullanicinin kendi fotografi mi
    public ReadingStatus Status { get; set; }
    public bool IsFavorite { get; set; }
    public decimal? Rating { get; set; }
    public string? Review { get; set; }
    public int? CurrentPage { get; set; }           // null: ilerleme girilmemiş, 0: henüz ilerlememiş
    public double? ProgressPercentage { get; set; } // null: hesaplanamıyor (toplam sayfa bilinmiyor veya ilerleme girilmemiş)
    // Eski alan (geriye dönük uyumluluk): yalnızca GERÇEK tam başlangıç tarihi bilindiğinde dolu, kısmi/bilinmeyende null.
    public DateTime? StartedAt { get; set; }

    // Başlangıç tarihi bileşenleri (hassasiyete göre): yalnızca yıl, ay+yıl, tam tarih veya hepsi null (bilinmiyor).
    public int? StartedYear { get; set; }
    public int? StartedMonth { get; set; }
    public int? StartedDay { get; set; }

    public int? FinishedYear { get; set; }
    public int? FinishedMonth { get; set; }
    public int? FinishedDay { get; set; }
    // Tam tarih (gün, ay, yıl) biliniyorsa hesaplanan tarih; bilinmiyorsa null (asla sahte gün üretilmez)
    public DateOnly? FinishedDate => (FinishedYear.HasValue && FinishedMonth.HasValue && FinishedDay.HasValue)
        ? new DateOnly(FinishedYear.Value, FinishedMonth.Value, FinishedDay.Value)
        : null;

    // Tam başlangıç tarihi biliniyorsa hesaplanan tarih; kısmi veya bilinmiyorsa null (asla sahte gün üretilmez)
    public DateOnly? StartedDate => (StartedYear.HasValue && StartedMonth.HasValue && StartedDay.HasValue)
        ? new DateOnly(StartedYear.Value, StartedMonth.Value, StartedDay.Value)
        : null;

    public DateTime AddedAt { get; set; }
    public DateTime? DidNotFinishAt { get; set; }

    // null: kitap aktif kitaplıkta, dolu: kitap arşivde (arşive kaldırıldığı UTC tarih)
    public DateTime? ArchivedAt { get; set; }

    public int? PageCount { get; set; }

    // Gecerli tur: kullanicinin sectigi varsa o, yoksa katalogdaki tur; ikisi de yoksa null.
    public string? Genre { get; set; }
    // Tur kullanicinin kendi secimi mi (false: katalogdan geliyor veya bos)
    public bool HasCustomGenre { get; set; }
}
