using System.Globalization;

namespace BookApp.Application.Helpers;

// Uygulamanin sabit tur listesi ve dis kaynaklardan gelen tur metnini bu listeye ceviren kurallar.
//
// Neden sabit liste: dis servisler turu farkli dillerde ve yazilislarda verir ("Fiction", "fantastik",
// "Literature, Turkish"); istatistikte ayni tur birden fazla satira bolunmesin diye her tur tek bir
// Turkce adla saklanir. Listede olmayan bir tur kaydedilmez (null kalir).
//
// Ayni liste frontend'de src/api/genres.ts icinde de vardir; ikisi ayni sirada ve ayni yazilista tutulmalidir.
public static class GenreCatalog
{
    public static readonly IReadOnlyList<string> All = new[]
    {
        "Roman",
        "Romantik",
        "Fantastik",
        "Bilim Kurgu",
        "Polisiye",
        "Korku-Gerilim",
        "Klasik",
        "Tarih",
        "Biyografi",
        "Felsefe",
        "Psikoloji",
        "Kişisel Gelişim",
        "Şiir",
        "Deneme",
        "Çocuk",
        "Bilim",
        "Siyaset",
    };

    private static readonly CultureInfo Turkish = new("tr-TR");

    // Dis kaynaklardaki anahtar kelimeler -> tur. Sira onemlidir: ilk eslesen kazanir, bu yuzden
    // ozel turler (ör. "science fiction") genel olanlardan ("fiction", "science") once gelir.
    // Anahtarlar kucuk harfli ve Turkce kurallarla kucultulmus metinde aranir. Kisa Turkce kelimeler ("aşk", "anı")
    // bilerek yok: "başka", "Romanı" gibi kelimelerin icinde gecip yanlis ture cevirirlerdi.
    private static readonly (string Keyword, string Genre)[] Keywords =
    {
        ("science fiction", "Bilim Kurgu"),
        ("bilim kurgu", "Bilim Kurgu"),
        ("bilimkurgu", "Bilim Kurgu"),
        ("sci-fi", "Bilim Kurgu"),
        ("dystopia", "Bilim Kurgu"),
        ("distopya", "Bilim Kurgu"),
        ("fantasy", "Fantastik"),
        ("fantastik", "Fantastik"),
        ("romance", "Romantik"),
        ("romantic", "Romantik"),
        ("romantik", "Romantik"),
        ("love stor", "Romantik"),
        ("mystery", "Polisiye"),
        ("detective", "Polisiye"),
        ("crime", "Polisiye"),
        ("polisiye", "Polisiye"),
        ("dedektif", "Polisiye"),
        ("horror", "Korku-Gerilim"),
        ("thriller", "Korku-Gerilim"),
        ("suspense", "Korku-Gerilim"),
        ("korku", "Korku-Gerilim"),
        ("gerilim", "Korku-Gerilim"),
        ("juvenile", "Çocuk"),
        ("children", "Çocuk"),
        ("çocuk", "Çocuk"),
        ("biography", "Biyografi"),
        ("autobiography", "Biyografi"),
        ("memoir", "Biyografi"),
        ("biyografi", "Biyografi"),
        ("poetry", "Şiir"),
        ("şiir", "Şiir"),
        ("essay", "Deneme"),
        ("deneme", "Deneme"),
        ("philosophy", "Felsefe"),
        ("felsefe", "Felsefe"),
        ("psychology", "Psikoloji"),
        ("psikoloji", "Psikoloji"),
        ("self-help", "Kişisel Gelişim"),
        ("self help", "Kişisel Gelişim"),
        ("kişisel gelişim", "Kişisel Gelişim"),
        ("history", "Tarih"),
        ("tarih", "Tarih"),
        ("political", "Siyaset"),
        ("politics", "Siyaset"),
        ("communism", "Siyaset"),
        ("socialism", "Siyaset"),
        ("siyaset", "Siyaset"),
        ("classic", "Klasik"),
        ("klasik", "Klasik"),
        ("science", "Bilim"),
        ("bilim", "Bilim"),
        ("fiction", "Roman"),
        ("novel", "Roman"),
        ("literature", "Roman"),
        ("roman", "Roman"),
        ("edebiyat", "Roman"),
    };

    // Kullanicinin sectigi tur: yalnizca listedeki adlar kabul edilir (buyuk/kucuk harf farki onemsiz).
    // Listedeyse listedeki yazilisi, degilse null doner.
    public static string? Find(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
            return null;

        var trimmed = value.Trim();
        return All.FirstOrDefault(g => string.Compare(g, trimmed, Turkish, CompareOptions.IgnoreCase) == 0);
    }

    // Dis kaynaktan (Google Books kategorisi, Open Library konusu) veya eski kayitlardan gelen serbest metni
    // listedeki bir ture cevirir. Once birebir ad, sonra anahtar kelime aranir; eslesme yoksa null.
    public static string? Normalize(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw))
            return null;

        var exact = Find(raw);
        if (exact is not null)
            return exact;

        var text = raw.Trim().ToLower(Turkish);
        foreach (var (keyword, genre) in Keywords)
        {
            if (text.Contains(keyword, StringComparison.Ordinal))
                return genre;
        }

        return null;
    }
}
