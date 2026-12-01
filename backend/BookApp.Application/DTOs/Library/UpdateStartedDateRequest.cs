namespace BookApp.Application.DTOs.Library;

/// <summary>
/// Kullanıcının kitabın başlangıç tarihini sonradan düzenlemesi için kullanılır.
/// Tam olarak biri belirtilmelidir: StartedDate (hassasiyetine göre) veya StartedDateUnknown: true.
/// </summary>
public class UpdateStartedDateRequest
{
    /// <summary>
    /// Başlangıç tarihi, bilinen hassasiyette (bitiş tarihiyle aynı model):
    ///   - Yalnızca yıl: { year }
    ///   - Ay ve yıl: { year, month }
    ///   - Tam tarih: { year, month, day }
    /// Bilinmeyen bileşen gönderilmez; sunucu bunları ASLA uydurmaz (1 Ocak / ayın 1'i gibi yapay değer yazılmaz).
    /// </summary>
    public CompletionDateDto? StartedDate { get; set; }

    /// <summary>
    /// Kullanıcı başlangıç tarihini bilmiyor/hatırlamıyor olarak ayarlamak isterse true gönderir:
    /// başlangıç tarihinin tüm bileşenleri (ve eski StartedAt alanı) null olur.
    /// StartedDate ile birlikte gönderilemez.
    /// </summary>
    public bool? StartedDateUnknown { get; set; }
}
