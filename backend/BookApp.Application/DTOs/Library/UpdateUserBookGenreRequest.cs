using System.Text.Json.Serialization;

namespace BookApp.Application.DTOs.Library;

// PUT /api/Library/{id}/genre. genre: GenreCatalog listesinden biri; null (veya bos) kullanicinin secimini kaldirir.
public class UpdateUserBookGenreRequest
{
    // JSON icinde genre alani mutlaka bulunmali; acikca null gonderilmesi kabul edilir.
    [JsonRequired]
    public string? Genre { get; set; }
}
