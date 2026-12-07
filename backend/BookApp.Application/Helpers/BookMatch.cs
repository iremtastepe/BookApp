using System.Text;

namespace BookApp.Application.Helpers;

// Ayni eserin farkli baskilarini tanir: "Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik" ile
// "HGOİ 1: Lordlar Ve Varisler" ayni kitaptir. Kapagi olmayan bir baskiya baska baskinin kapagini
// odunc vermek icin kullanilir; bu yuzden emin olmadiginda "farkli" der.
public static class BookMatch
{
    // Bundan kisa baslik parcalari ("cilt 1", "roman") tek basina eslesme sayilmaz.
    private const int MinSegmentLength = 5;

    // Baslik parcasinda eser kimligi tasimayan kelimeler ("Cilt 1", "Ciltli", "1. Kitap"). Rakamlar da atilir.
    private static readonly HashSet<string> GenericWords =
    [
        "cilt", "ciltli", "ciltsiz", "kitap", "roman", "bolum", "seri", "serisi", "kisim", "ozel", "baski", "basim",
        "edition", "vol", "volume", "book", "part", "the", "a", "an"
    ];

    private static readonly char[] SegmentSeparators = ['-', '–', '—', ':', '/', '|', '(', ')', '[', ']', ';'];

    public static bool IsSameWork(string titleA, string authorA, string titleB, string authorB)
    {
        var surnameA = Surname(authorA);
        var surnameB = Surname(authorB);
        if (surnameA is null || surnameA != surnameB)
        {
            return false;
        }

        var segmentsB = Segments(titleB);
        return Segments(titleA)
            .Where(segmentsB.Contains)
            .Any(shared => !SeriesConflict(titleA, titleB, shared));
    }

    // Ortak parca seri adi olabilir: "Lordlar ve Varisler - Hepimiz Gökyüzü Olmak İstedik" ile
    // "Hepimiz Gökyüzü Olmak İstedik - Krallar ve Soytarıları" ayni seri, farkli kitap. Ortak parca disinda
    // ikisinde de anlamli kelime kaliyor ve bunlar hic ortusmuyorsa farkli kitap sayilir.
    // "HGOİ" gibi kisa kisaltmalar (5 harften kisa) bu karsilastirmaya girmez.
    private static bool SeriesConflict(string titleA, string titleB, string shared)
    {
        var sharedWords = shared.Split(' ').ToHashSet();
        var restA = DistinctiveWords(titleA, sharedWords);
        var restB = DistinctiveWords(titleB, sharedWords);
        return restA.Count > 0 && restB.Count > 0 && !restA.Overlaps(restB);
    }

    private static HashSet<string> DistinctiveWords(string title, HashSet<string> sharedWords) =>
        Meaningful(title).Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .Where(word => word.Length >= MinSegmentLength && !sharedWords.Contains(word))
            .ToHashSet();

    // Arama sorgusu icin basligin en anlamli parcasi: en uzun parca (orijinal yazimiyla).
    public static string MainTitle(string title)
    {
        var parts = title
            .Split(SegmentSeparators, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Where(part => Meaningful(part).Length >= MinSegmentLength)
            .ToList();
        return parts.Count == 0 ? title.Trim() : parts.MaxBy(part => part.Length)!;
    }

    // Arama sorgulari icin basligin anlamli parcalari (sadelestirilmis), uzundan kisaya.
    public static IReadOnlyList<string> TitleParts(string title) =>
        title.Split(SegmentSeparators, StringSplitOptions.RemoveEmptyEntries)
            .Select(Meaningful)
            .Where(part => part.Length >= MinSegmentLength)
            .Distinct()
            .OrderByDescending(part => part.Length)
            .ToList();

    // Ilk yazarin soyadi (son kelimesi), sadelestirilmis. "Bilinmeyen Yazar" veya bos ise null.
    public static string? Surname(string author)
    {
        if (string.IsNullOrWhiteSpace(author) || author.Trim() == "Bilinmeyen Yazar")
        {
            return null;
        }

        var first = author.Split([',', '&', ';'], StringSplitOptions.RemoveEmptyEntries)[0];
        var words = Fold(first).Split(' ', StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? null : words[^1];
    }

    // Soyadi orijinal yazimiyla (arama sorgusu icin).
    public static string? SurnameText(string author)
    {
        if (Surname(author) is null)
        {
            return null;
        }

        var first = author.Split([',', '&', ';'], StringSplitOptions.RemoveEmptyEntries)[0];
        var words = first.Split([' ', '.'], StringSplitOptions.RemoveEmptyEntries);
        return words.Length == 0 ? null : words[^1];
    }

    private static HashSet<string> Segments(string title)
    {
        var segments = title
            .Split(SegmentSeparators, StringSplitOptions.RemoveEmptyEntries)
            .Select(Meaningful)
            .Where(segment => segment.Length >= MinSegmentLength)
            .ToHashSet();

        var whole = Meaningful(title);
        if (whole.Length >= MinSegmentLength)
        {
            segments.Add(whole);
        }

        return segments;
    }

    // Sadelestirilmis metinden rakamlar ve genel kelimeler cikarilir.
    private static string Meaningful(string text) =>
        string.Join(' ', Fold(text).Split(' ').Where(word => !word.All(char.IsDigit) && !GenericWords.Contains(word)));

    // Kucuk harf, Turkce harfler sadelestirilmis, harf/rakam disi karakterler bosluk, tek bosluk.
    public static string Fold(string text)
    {
        var builder = new StringBuilder(text.Length);
        foreach (var raw in text)
        {
            var c = raw switch
            {
                'İ' or 'I' or 'ı' or 'î' or 'Î' => 'i',
                'Ç' or 'ç' => 'c',
                'Ğ' or 'ğ' => 'g',
                'Ö' or 'ö' => 'o',
                'Ş' or 'ş' => 's',
                'Ü' or 'ü' or 'û' or 'Û' => 'u',
                'â' or 'Â' => 'a',
                _ => char.ToLowerInvariant(raw)
            };
            builder.Append(char.IsLetterOrDigit(c) ? c : ' ');
        }

        return string.Join(' ', builder.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries));
    }
}
