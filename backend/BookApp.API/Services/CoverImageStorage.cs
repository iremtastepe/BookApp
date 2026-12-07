namespace BookApp.API.Services;

// Kullanicilarin kapak fotograflarini sunucu diskinde saklar: <icerik kokü>/wwwroot/covers/<guid>.<uzanti>,
// "/covers/<dosya>" adresinden sunulur. Dosya turu uzantiya veya istemcinin bildirdigi turune degil,
// dosyanin ilk baytlarina bakilarak belirlenir.
public class CoverImageStorage
{
    public const long MaxBytes = 5 * 1024 * 1024;
    public const string RequestPath = "/covers";

    public string Directory { get; }

    public CoverImageStorage(IWebHostEnvironment environment)
    {
        Directory = Path.Combine(environment.ContentRootPath, "wwwroot", "covers");
        System.IO.Directory.CreateDirectory(Directory);
    }

    // Kaydedilen dosyanin adresini doner. Gecersiz dosyada ArgumentException.
    public async Task<string> SaveAsync(IFormFile file, CancellationToken cancellationToken)
    {
        if (file.Length == 0)
        {
            throw new ArgumentException("Fotoğraf boş.");
        }

        if (file.Length > MaxBytes)
        {
            throw new ArgumentException("Fotoğraf en fazla 5 MB olabilir.");
        }

        await using var buffer = new MemoryStream();
        await file.CopyToAsync(buffer, cancellationToken);
        var bytes = buffer.ToArray();

        var extension = DetectExtension(bytes)
                        ?? throw new ArgumentException("Yalnızca JPEG, PNG veya WebP fotoğraf yüklenebilir.");

        var name = $"{Guid.NewGuid():N}{extension}";
        await File.WriteAllBytesAsync(Path.Combine(Directory, name), bytes, cancellationToken);
        return $"{RequestPath}/{name}";
    }

    // Yalnizca bu klasordeki, bizim urettigimiz adreslerdeki dosyayi siler; digerlerini yok sayar.
    public void Delete(string? url)
    {
        if (url is null || !url.StartsWith(RequestPath + "/", StringComparison.Ordinal))
        {
            return;
        }

        var name = Path.GetFileName(url);
        if (name != url[(RequestPath.Length + 1)..])
        {
            return;
        }

        var path = Path.Combine(Directory, name);
        if (File.Exists(path))
        {
            File.Delete(path);
        }
    }

    public static string? DetectExtension(ReadOnlySpan<byte> bytes)
    {
        if (bytes.Length >= 3 && bytes[0] == 0xFF && bytes[1] == 0xD8 && bytes[2] == 0xFF)
        {
            return ".jpg";
        }

        if (bytes.Length >= 8 && bytes[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }))
        {
            return ".png";
        }

        if (bytes.Length >= 12
            && bytes[..4].SequenceEqual("RIFF"u8)
            && bytes[8..12].SequenceEqual("WEBP"u8))
        {
            return ".webp";
        }

        return null;
    }
}
