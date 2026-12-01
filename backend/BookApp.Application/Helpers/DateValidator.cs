using System.Globalization;
using BookApp.Application.DTOs.Library;

namespace BookApp.Application.Helpers;

/// <summary>
/// Tamamlanma ve başlangıç tarihlerinin geçerliliğini ve takvim kurallarını denetleyen yardımcı sınıf.
/// Ayrıca yıl/ay aralığı kuralını (hedefler, istatistikler, bitirme tarihi) tek yerde tutar.
/// </summary>
public static class DateValidator
{
    // Uygulamada kabul edilen en küçük yıl (hedef, istatistik ve bitirme tarihi için ortak)
    public const int MinYear = 2000;

    // Kabul edilen en büyük yıl: içinde bulunulan yıl + 1 (gelecek yıl için hedef planlanabilir)
    public static int MaxYear => DateTime.UtcNow.Year + 1;

    // Türkçe kültür formatlama için
    private static readonly CultureInfo TurkishCulture = new("tr-TR");

    /// <summary>
    /// Yıl, MinYear ile MaxYear (dahil) arasında olmalıdır. Aksi halde ArgumentException (400) fırlatır.
    /// Hedefler (PUT/GET) ve istatistik sorguları bu metodu kullanır.
    /// </summary>
    public static void ValidateYearRange(int year)
    {
        if (year < MinYear || year > MaxYear)
            throw new ArgumentException($"Yıl {MinYear} ile {MaxYear} arasında olmalıdır.");
    }

    /// <summary>
    /// Ay 1 ile 12 arasında olmalıdır. Aksi halde ArgumentException (400) fırlatır.
    /// </summary>
    public static void ValidateMonth(int month)
    {
        if (month < 1 || month > 12)
            throw new ArgumentException("Ay 1 ile 12 arasında olmalıdır.");
    }

    /// <summary>
    /// Gelen tarih nesnesini (tam tarih, ay-yıl veya sadece yıl) doğrular.
    /// Hata varsa ArgumentException fırlatır.
    /// </summary>
    public static void ValidateCompletionDate(CompletionDateDto? date)
    {
        if (date is null)
            throw new ArgumentException("Tarih bilgisi boş olamaz.");

        var hasYear = date.Year.HasValue;
        var hasMonth = date.Month.HasValue;
        var hasDay = date.Day.HasValue;

        // Hiçbir alan gönderilmemişse
        if (!hasYear && !hasMonth && !hasDay)
            throw new ArgumentException("Tarih bilgisi en az yıl içermelidir.");

        // Hiyerarşi kontrolleri:
        // Gün gönderildiyse ay ve yıl zorunludur
        if (hasDay && (!hasMonth || !hasYear))
            throw new ArgumentException("Gün belirtildiğinde ay ve yıl da belirtilmelidir.");

        // Ay gönderildiyse yıl zorunludur
        if (hasMonth && !hasYear)
            throw new ArgumentException("Ay belirtildiğinde yıl da belirtilmelidir.");

        var year = date.Year!.Value;

        // Alt sınır: hedef ve istatistiklerle aynı kural (MinYear)
        if (year < MinYear)
            throw new ArgumentException($"Yıl {MinYear} veya daha büyük olmalıdır.");

        // Teknik güvenlik: 9999'dan büyük yıllar DateTime ile hesaplanamaz; zaten gelecek tarihtir
        if (year > 9999)
            throw new ArgumentException("Gelecekteki bir yıl tamamlanma yılı olarak girilemez.");

        // Yerel saat dilimi toleransı: Sunucu UTC takvim tarihinden en fazla 1 gün ilerisi kabul edilir
        var maxCalendarDate = DateTime.UtcNow.Date.AddDays(1);
        var maxYear = maxCalendarDate.Year;
        var maxMonth = maxCalendarDate.Month;

        // 1. Sadece Yıl kontrolü
        if (!hasMonth && !hasDay)
        {
            if (year > maxYear)
                throw new ArgumentException($"Gelecekteki bir yıl ({year}) tamamlanma yılı olarak girilemez.");

            return;
        }

        // 2. Yıl ve Ay kontrolleri
        var month = date.Month!.Value;
        ValidateMonth(month);

        if (!hasDay)
        {
            // Sadece Yıl + Ay: Gelecek ay kontrolü (1 gün tolerans ayı veya yılı aşamaz)
            if (year > maxYear || (year == maxYear && month > maxMonth))
                throw new ArgumentException("Gelecekteki bir ay/yıl tamamlanma tarihi olarak girilemez.");

            return;
        }

        // 3. Tam Tarih (Yıl + Ay + Gün) kontrolleri
        var day = date.Day!.Value;
        if (day < 1 || day > 31)
            throw new ArgumentException("Gün 1 ile 31 arasında olmalıdır.");

        var daysInMonth = DateTime.DaysInMonth(year, month);
        if (day > daysInMonth)
            throw new ArgumentException($"{year} yılı {month}. ayı için gün {daysInMonth} değerinden büyük olamaz.");

        var completionDate = new DateTime(year, month, day);
        if (completionDate > maxCalendarDate)
            throw new ArgumentException("Gelecekteki bir tarih tamamlanma tarihi olarak girilemez.");
    }

    /// <summary>
    /// Başlangıç tarihini doğrular. Bitiş tarihiyle aynı hassasiyetler kabul edilir:
    /// yalnızca yıl, ay ve yıl veya tam tarih. Yıl her durumda zorunludur; gün belirtildiyse ay da belirtilmelidir.
    /// Bilinmeyen tarih bu metotla değil, StartedDateUnknown ile ifade edilir.
    /// </summary>
    public static void ValidateStartDate(CompletionDateDto? date)
    {
        if (date is null)
            throw new ArgumentException("Tarih bilgisi boş olamaz.");

        var hasYear = date.Year.HasValue;
        var hasMonth = date.Month.HasValue;
        var hasDay = date.Day.HasValue;

        if (!hasYear && !hasMonth && !hasDay)
            throw new ArgumentException("Tarih bilgisi en az yıl içermelidir.");

        if (!hasYear)
            throw new ArgumentException("Başlangıç tarihi için yıl zorunludur.");

        if (hasDay && !hasMonth)
            throw new ArgumentException("Başlangıç tarihinde gün belirtildiğinde ay da belirtilmelidir.");

        var year = date.Year!.Value;

        if (year < MinYear)
            throw new ArgumentException($"Başlangıç yılı {MinYear} veya daha büyük olmalıdır.");

        if (year > 9999)
            throw new ArgumentException("Gelecekteki bir tarih başlangıç tarihi olarak girilemez.");

        // Yerel saat dilimi toleransı: UTC takvim gününden en fazla 1 gün ilerisi kabul edilir
        var maxCalendarDate = DateTime.UtcNow.Date.AddDays(1);

        // 1. Yalnızca yıl
        if (!hasMonth)
        {
            if (year > maxCalendarDate.Year)
                throw new ArgumentException($"Gelecekteki bir yıl ({year}) başlangıç yılı olarak girilemez.");

            return;
        }

        var month = date.Month!.Value;
        ValidateMonth(month);

        // 2. Ay ve yıl
        if (!hasDay)
        {
            if (year > maxCalendarDate.Year || (year == maxCalendarDate.Year && month > maxCalendarDate.Month))
                throw new ArgumentException("Gelecekteki bir ay/yıl başlangıç tarihi olarak girilemez.");

            return;
        }

        // 3. Tam tarih
        var day = date.Day!.Value;
        if (day < 1 || day > 31)
            throw new ArgumentException("Gün 1 ile 31 arasında olmalıdır.");

        var daysInMonth = DateTime.DaysInMonth(year, month);
        if (day > daysInMonth)
            throw new ArgumentException($"{year} yılı {month}. ayı için gün {daysInMonth} değerinden büyük olamaz.");

        var startDate = new DateTime(year, month, day);

        if (startDate > maxCalendarDate)
            throw new ArgumentException("Gelecekteki bir tarih başlangıç tarihi olarak girilemez.");
    }

    /// <summary>
    /// DateTime değerini saat diliminden bağımsız UTC takvim gününe (DateOnly) dönüştürür.
    /// Unspecified değerler doğrudan UTC kabul edilir.
    /// </summary>
    public static DateOnly ToUtcCalendarDate(DateTime dateTime)
    {
        var utc = dateTime.Kind switch
        {
            DateTimeKind.Utc => dateTime,
            DateTimeKind.Local => dateTime.ToUniversalTime(),
            _ => DateTime.SpecifyKind(dateTime, DateTimeKind.Utc)
        };

        return DateOnly.FromDateTime(utc);
    }

    /// <summary>
    /// Başlangıç tarihinin bitirme tarihinden sonra olup olmadığını, iki tarihin de BİLİNEN ortak hassasiyetinde kontrol eder.
    /// Yalnızca kesin olarak kanıtlanabilen çelişki true döner (başlangıç yılı 2024, bitiş yılı 2023: çelişki;
    /// başlangıç 2023, bitiş Mayıs 2023: tek başına çelişki değil). Bilinmeyen bileşen için asla varsayım yapılmaz.
    /// </summary>
    public static bool IsStartedAfterFinished(int startYear, int? startMonth, int? startDay, int? finishedYear, int? finishedMonth, int? finishedDay)
    {
        if (!finishedYear.HasValue)
            return false;

        if (startYear != finishedYear.Value)
            return startYear > finishedYear.Value;

        // Yıllar aynı: ay ancak iki tarafta da biliniyorsa karşılaştırılır
        if (!startMonth.HasValue || !finishedMonth.HasValue)
            return false;

        if (startMonth.Value != finishedMonth.Value)
            return startMonth.Value > finishedMonth.Value;

        // Aylar aynı: gün ancak iki tarafta da biliniyorsa karşılaştırılır
        if (!startDay.HasValue || !finishedDay.HasValue)
            return false;

        return startDay.Value > finishedDay.Value;
    }

    /// <summary>
    /// Başlangıç tarihinin (tam tarih) bitirme tarihinden sonra olup olmadığını bilinen hassasiyete göre kontrol eder.
    /// startedAt > finishedDate ise true döner (çelişki var).
    /// </summary>
    public static bool IsStartedAfterFinished(DateTime startedAt, int? finishedYear, int? finishedMonth, int? finishedDay)
    {
        var start = ToUtcCalendarDate(startedAt);
        return IsStartedAfterFinished(start.Year, start.Month, start.Day, finishedYear, finishedMonth, finishedDay);
    }

    /// <summary>
    /// Başlangıç tarihinin yarım bırakma tarihinden sonra olup olmadığını ±1 gün toleransıyla kontrol eder.
    /// startedAt.Date > didNotFinishAt.Date.AddDays(1) ise true döner (çelişki var).
    /// </summary>
    public static bool IsStartedAfterDidNotFinish(DateTime startedAt, DateTime didNotFinishAt)
    {
        var startDate = ToUtcCalendarDate(startedAt);
        var dnfDate = ToUtcCalendarDate(didNotFinishAt);

        return startDate > dnfDate.AddDays(1);
    }

    /// <summary>
    /// Kısmi veya tam başlangıç tarihinin yarım bırakma tarihinden (UTC takvim günü + 1 gün tolerans) sonra olup
    /// olmadığını, başlangıcın BİLİNEN hassasiyetinde kontrol eder. Yalnızca kanıtlanabilen çelişki true döner.
    /// </summary>
    public static bool IsStartedAfterDidNotFinish(int startYear, int? startMonth, int? startDay, DateTime didNotFinishAt)
    {
        var limit = ToUtcCalendarDate(didNotFinishAt).AddDays(1);

        if (startYear != limit.Year)
            return startYear > limit.Year;

        if (!startMonth.HasValue)
            return false;

        if (startMonth.Value != limit.Month)
            return startMonth.Value > limit.Month;

        if (!startDay.HasValue)
            return false;

        return startDay.Value > limit.Day;
    }

    /// <summary>
    /// Kısmi veya tam bitirme tarihini kullanıcı dostu Türkçe metin olarak biçimlendirir.
    /// </summary>
    public static string FormatPartialDate(int? year, int? month, int? day)
    {
        if (!year.HasValue)
            return "-";

        if (!month.HasValue)
            return year.Value.ToString();

        if (!day.HasValue)
        {
            var date = new DateTime(year.Value, month.Value, 1);
            return date.ToString("MMMM yyyy", TurkishCulture);
        }

        var fullDate = new DateTime(year.Value, month.Value, day.Value);
        return fullDate.ToString("d MMMM yyyy", TurkishCulture);
    }

    /// <summary>
    /// DateTime nesnesini Türkçe "d MMMM yyyy" formatında biçimlendirir.
    /// </summary>
    public static string FormatCalendarDate(DateTime dateTime)
    {
        var d = ToUtcCalendarDate(dateTime);
        var dt = new DateTime(d.Year, d.Month, d.Day);
        return dt.ToString("d MMMM yyyy", TurkishCulture);
    }
}