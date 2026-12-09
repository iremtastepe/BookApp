using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;
using BookApp.Application.Helpers;
using BookApp.Application.Interfaces;
using BookApp.Domain.Entities;
using BookApp.Domain.Enums;
using BookApp.Application.Exceptions;

namespace BookApp.Application.Services;

public class UserBookService : IUserBookService
{
    private readonly IUserBookRepository _userBookRepository;
    private readonly IBookRepository _bookRepository;

    public UserBookService(IUserBookRepository userBookRepository, IBookRepository bookRepository)
    {
        _userBookRepository = userBookRepository;
        _bookRepository = bookRepository;
    }

    public async Task<UserBookDto> AddToLibraryAsync(int userId, AddToLibraryRequest request)
    {
        var book = await _bookRepository.GetByIdAsync(request.BookId);
        if (book is null)
            throw new KeyNotFoundException("Kitap bulunamadı.");

        var alreadyExists = await _userBookRepository.ExistsAsync(userId, request.BookId);
        if (alreadyExists)
            throw new InvalidOperationException("Bu kitap zaten kitaplığınızda ekli veya arşivinizde. Arşivdeyse arşiv listenizden geri yükleyebilirsiniz.");

        var userBook = new UserBook
        {
            UserId = userId,
            BookId = request.BookId,
            Status = ReadingStatus.NotStarted,
            IsFavorite = false,
            PageCount = (book.PageCount is > 0 and <= 10000)
                ? book.PageCount
                : null,
            AddedAt = DateTime.UtcNow,
            Book = book
        };

        await _userBookRepository.AddAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<PagedResponse<UserBookDto>> GetLibraryAsync(int userId, LibraryQuery query)
    {
        if (query.Page < 1)
            throw new ArgumentException("page 1 veya daha büyük olmalıdır.");

        if (query.PageSize < 1 || query.PageSize > 50)
            throw new ArgumentException("pageSize 1 ile 50 arasında olmalıdır.");

        foreach (var status in query.Status)
        {
            if (!Enum.IsDefined(status))
            {
                var validValues = string.Join(", ", Enum.GetValues<ReadingStatus>().Select(s => $"{(int)s} ({s})"));
                throw new ArgumentException($"Geçersiz okuma durumu. Geçerli değerler: {validValues}.");
            }
        }

        var (items, total) = await _userBookRepository.GetPagedByUserIdAsync(userId, query);

        return new PagedResponse<UserBookDto>
        {
            Items = items.Select(MapToDto).ToList(),
            TotalCount = total,
            Page = query.Page,
            PageSize = query.PageSize
        };
    }

    // Salt okuma: arsivli kayit da doner. Baskasinin kaydi "yok" sayilir (404).
    public async Task<UserBookDto> GetByIdAsync(int userId, int userBookId)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdateStatusAsync(int userId, int userBookId, UpdateUserBookStatusRequest request)
    {
        if (!Enum.IsDefined(request.Status))
        {
            var validValues = string.Join(", ", Enum.GetValues<ReadingStatus>().Select(s => $"{(int)s} ({s})"));
            throw new ArgumentException($"Geçersiz okuma durumu. Geçerli değerler: {validValues}.");
        }

        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        // Read dışındaki bir duruma geçiliyorsa tarih parametresi kabul edilmez
        if (request.Status != ReadingStatus.Read)
        {
            if (request.FinishedDate is not null || request.FinishedDateUnknown == true)
                throw new ArgumentException("Bitiş tarihi yalnızca 'Okundu' (Read) durumu için belirtilebilir.");

            ApplyStatusChange(userBook, request.Status);
        }
        else
        {
            // Çelişen tarih parametreleri kontrolü: her durumda (zaten Read olsa bile) reddedilir
            var hasFinishedDate = request.FinishedDate is not null;
            var isUnknown = request.FinishedDateUnknown == true;

            if (hasFinishedDate && isUnknown)
                throw new ArgumentException("finishedDate ve finishedDateUnknown aynı anda belirtilemez.");

            // Kitap zaten Read durumundaysa: durumun tekrar Read gönderilmesi mevcut bitiş tarihini ASLA sessizce değiştirmez veya temizlemez.
            //   - Tarih belirtilmediyse: hiçbir şey değişmez (200).
            //   - Belirtilen tarih mevcut tarihle aynıysa (veya bilinmiyor zaten bilinmiyorsa): hiçbir şey değişmez (200).
            //   - Farklıysa: 400. Bitiş tarihini değiştirmek için PUT /api/Library/{id}/finished-date kullanılmalıdır.
            // Doğrulamalar hiçbir alan değiştirilmeden önce yapılır (validation-first).
            if (userBook.Status == ReadingStatus.Read)
            {
                const string changeDateHint = "Bitiş tarihini değiştirmek için PUT /api/Library/{id}/finished-date kullanın.";

                if (isUnknown)
                {
                    var alreadyUnknown = userBook.FinishedYear is null && userBook.FinishedMonth is null && userBook.FinishedDay is null;
                    if (!alreadyUnknown)
                        throw new ArgumentException($"Kitap zaten 'Okundu' durumunda ve bitiş tarihi kayıtlı; tarih sessizce 'bilinmiyor' yapılamaz. {changeDateHint}");
                }
                else if (hasFinishedDate)
                {
                    DateValidator.ValidateCompletionDate(request.FinishedDate);

                    var sameDate = userBook.FinishedYear == request.FinishedDate!.Year
                                   && userBook.FinishedMonth == request.FinishedDate.Month
                                   && userBook.FinishedDay == request.FinishedDate.Day;
                    if (!sameDate)
                        throw new ArgumentException($"Kitap zaten 'Okundu' durumunda ve gönderilen bitiş tarihi mevcut tarihten farklı. {changeDateHint}");
                }
                // Tarih belirtilmediyse: mevcut kayıt aynen korunur
            }
            else
            {
                // Kitap ilk kez Read durumuna geçiriliyorsa: seçeneklerden tam olarak biri zorunludur
                if (!hasFinishedDate && !isUnknown)
                    throw new ArgumentException("Okundu durumuna geçerken bitiş tarihi (finishedDate) veya bilinmiyor seçeneği (finishedDateUnknown: true) belirtilmelidir.");

                int? targetYear = null;
                int? targetMonth = null;
                int? targetDay = null;

                if (!isUnknown)
                {
                    // Validation-first: Tarih nesnesini doğrula
                    DateValidator.ValidateCompletionDate(request.FinishedDate);

                    targetYear = request.FinishedDate!.Year;
                    targetMonth = request.FinishedDate.Month;
                    targetDay = request.FinishedDate.Day;

                    // Başlangıç tarihi varsa çelişki kontrolü yap (yalnızca kanıtlanabilen çelişkiler)
                    EnsureFinishedNotBeforeStarted(userBook, targetYear, targetMonth, targetDay);
                }

                // Tüm doğrulamalar başarılı: Mutation-last
                ApplyStatusChange(userBook, ReadingStatus.Read);
                userBook.FinishedYear = targetYear;
                userBook.FinishedMonth = targetMonth;
                userBook.FinishedDay = targetDay;
            }
        }

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdateProgressAsync(int userId, int userBookId, UpdateProgressRequest request)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        // 7.4: Read koruması (validation-first, aşağıdaki "null temizle" dalından ÖNCE çalışmalıdır).
        // Okundu durumunda ve kullanıcının kişisel toplam sayfa sayısı biliniyorsa sayfa ilerlemesi tutarlı tutulur:
        //   - currentPage == PageCount -> kabul edilir (idempotent; eski, boş kalmış Read kayıtlarını da düzeltir)
        //   - currentPage <  PageCount -> 400
        //   - currentPage == null      -> 400 (ilerleme temizlenemez)
        //   - currentPage >  PageCount -> aşağıdaki mevcut "toplam sayfayı aşamaz" kontrolü 400 verir
        // Toplam sayfa sayısı bilinmiyorsa (null/0) bu kural uygulanmaz, mevcut davranış korunur.
        if (userBook.Status == ReadingStatus.Read && userBook.PageCount is > 0)
        {
            var readTotalPages = userBook.PageCount.Value;

            if (request.CurrentPage is null)
                throw new ArgumentException("Okundu durumundaki kitabın sayfa ilerlemesi temizlenemez. Sayfa ilerlemesini değiştirmek için önce kitabı 'Okunuyor' durumuna alın.");

            if (request.CurrentPage.Value < readTotalPages)
                throw new ArgumentException($"Okundu durumundaki kitabın sayfa ilerlemesi toplam sayfa sayısından ({readTotalPages}) düşük olamaz. Sayfa ilerlemesini değiştirmek için önce kitabı 'Okunuyor' durumuna alın.");
        }

        // null gönderilirse kayıtlı ilerleme temizlenir; okuma durumu değişmez
        if (request.CurrentPage is null)
        {
            userBook.CurrentPage = null;
            await _userBookRepository.UpdateAsync(userBook);
            return MapToDto(userBook);
        }

        var newPage = request.CurrentPage.Value;

        if (newPage < 0)
            throw new ArgumentException("Sayfa numarası negatif olamaz.");

        var totalPages = userBook.PageCount;
        var isTotalPagesKnown = totalPages is > 0;

        if (isTotalPagesKnown && newPage > totalPages)
            throw new ArgumentException($"Sayfa numarası kitabın toplam sayfa sayısını ({totalPages}) aşamaz.");

        var previousPage = userBook.CurrentPage ?? 0;

        // Otomatik durum geçişleri SADECE sayfa gerçekten ilerlediyse yapılır
        if (newPage > previousPage)
        {
            var isReachingEnd = isTotalPagesKnown && newPage == totalPages;

            // Son sayfaya ulaşınca otomatik "Read" geçişi sadece NotStarted/NextUp/Reading için geçerlidir.
            //   - Read: zaten bitmiş sayılır, tekrar geçiş gerekmez.
            //   - DidNotFinish: kullanıcının bilinçli kararıdır (kitabı yarım bıraktı). Son sayfa girilse bile
            //     durum DidNotFinish kalır, sadece CurrentPage güncellenir; Read'e geçişi kullanıcı açıkça yapar.
            var canAutoComplete = userBook.Status is not (ReadingStatus.Read or ReadingStatus.DidNotFinish);

            if (isReachingEnd && canAutoComplete)
            {
                // Validation-first: LocalDate veya UTC bitirme tarihi hesaplama ve kontrolü
                int? finYear;
                int? finMonth;
                int? finDay;

                if (request.LocalDate is not null)
                {
                    DateValidator.ValidateCompletionDate(request.LocalDate);
                    finYear = request.LocalDate.Year;
                    finMonth = request.LocalDate.Month;
                    finDay = request.LocalDate.Day;
                }
                else
                {
                    var utcNow = DateTime.UtcNow;
                    finYear = utcNow.Year;
                    finMonth = utcNow.Month;
                    finDay = utcNow.Day;

                    // Senaryo C: başlangıç (tam tarih) bugünden tam 1 gün ilerideyse UTC toleransı gereği bitirme günü başlangıç gününe hizalanır
                    var started = GetStarted(userBook);
                    if (started.Year.HasValue && started.Month.HasValue && started.Day.HasValue)
                    {
                        var startDate = new DateOnly(started.Year.Value, started.Month.Value, started.Day.Value);
                        var todayUtc = DateOnly.FromDateTime(utcNow);
                        if (startDate == todayUtc.AddDays(1))
                        {
                            finYear = startDate.Year;
                            finMonth = startDate.Month;
                            finDay = startDate.Day;
                        }
                    }
                }

                // Başlangıç tarihi varsa tutarlılık denetimi
                EnsureFinishedNotBeforeStarted(userBook, finYear, finMonth, finDay);

                // Doğrudan Read geçişi: NotStarted/NextUp durumundan tek işlemde son sayfaya gelindiğinde,
                // ara Reading geçişi yapılmadan doğrudan Read uygulanır. Böylece StartedAt uydurulmaz (null ise null kalır).
                ApplyStatusChange(userBook, ReadingStatus.Read);
                userBook.CurrentPage = newPage;
                userBook.FinishedYear = finYear;
                userBook.FinishedMonth = finMonth;
                userBook.FinishedDay = finDay;
            }
            else
            {
                // Kitap henüz bitmediyse, zaten Read ise veya DidNotFinish ise standart ilerleme:
                // sadece CurrentPage güncellenir (durum yalnızca NotStarted/NextUp -> Reading olabilir)
                userBook.CurrentPage = newPage;

                if (userBook.Status is ReadingStatus.NotStarted or ReadingStatus.NextUp)
                    ApplyStatusChange(userBook, ReadingStatus.Reading);
            }
        }
        else
        {
            userBook.CurrentPage = newPage;
        }

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdateFinishedDateAsync(int userId, int userBookId, UpdateFinishedDateRequest request)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        if (userBook.Status != ReadingStatus.Read)
            throw new InvalidOperationException("Yalnızca 'Okundu' (Read) durumundaki kitapların bitiş tarihi güncellenebilir.");

        var hasFinishedDate = request.FinishedDate is not null;
        var isUnknown = request.FinishedDateUnknown == true;

        if (hasFinishedDate && isUnknown)
            throw new ArgumentException("finishedDate ve finishedDateUnknown aynı anda belirtilemez.");

        if (!hasFinishedDate && !isUnknown)
            throw new ArgumentException("Bitiş tarihi (finishedDate) veya bilinmiyor seçeneği (finishedDateUnknown: true) belirtilmelidir.");

        int? targetYear = null;
        int? targetMonth = null;
        int? targetDay = null;

        if (!isUnknown)
        {
            // Validation-first
            DateValidator.ValidateCompletionDate(request.FinishedDate);

            targetYear = request.FinishedDate!.Year;
            targetMonth = request.FinishedDate.Month;
            targetDay = request.FinishedDate.Day;

            EnsureFinishedNotBeforeStarted(userBook, targetYear, targetMonth, targetDay);
        }

        // Mutation-last
        userBook.FinishedYear = targetYear;
        userBook.FinishedMonth = targetMonth;
        userBook.FinishedDay = targetDay;

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdateStartedDateAsync(int userId, int userBookId, UpdateStartedDateRequest request)
    {
        // 1. Validation-first: tam olarak biri belirtilmeli (tarih veya bilinmiyor)
        var hasDate = request.StartedDate is not null;
        var isUnknown = request.StartedDateUnknown == true;

        if (hasDate && isUnknown)
            throw new ArgumentException("startedDate ve startedDateUnknown aynı anda belirtilemez.");

        if (!hasDate && !isUnknown)
            throw new ArgumentException("Başlangıç tarihi (startedDate) veya bilinmiyor seçeneği (startedDateUnknown: true) belirtilmelidir.");

        // Tarih formatı ve geçerliliği (yalnızca yıl, ay-yıl veya tam tarih)
        if (hasDate)
            DateValidator.ValidateStartDate(request.StartedDate);

        // 2. Kayıt arama: kullanıcıya ait olmayan kayıtlar 404
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        // 3. Durum kontrolü: yalnızca Reading, Read veya DidNotFinish durumunda başlangıç tarihi girilebilir
        if (userBook.Status is ReadingStatus.NotStarted or ReadingStatus.NextUp)
            throw new InvalidOperationException("Yalnızca 'Okunuyor', 'Okundu' veya 'Yarım bırakıldı' durumundaki kitaplar için başlangıç tarihi düzenlenebilir.");

        // Bilinmiyor: tüm bileşenler ve eski StartedAt temizlenir
        if (isUnknown)
        {
            SetStarted(userBook, null, null, null);
            await _userBookRepository.UpdateAsync(userBook);
            return MapToDto(userBook);
        }

        // Yalnızca BİLİNEN bileşenler yazılır; bilinmeyen gün/ay ASLA uydurulmaz
        var year = request.StartedDate!.Year!.Value;
        int? month = request.StartedDate.Month;
        int? day = request.StartedDate.Day;

        // 4. Tutarlılık kontrolleri (yalnızca kesin kanıtlanabilen çelişkiler)
        if (userBook.Status == ReadingStatus.Read && userBook.FinishedYear.HasValue)
        {
            if (DateValidator.IsStartedAfterFinished(year, month, day, userBook.FinishedYear, userBook.FinishedMonth, userBook.FinishedDay))
            {
                var startedStr = DateValidator.FormatPartialDate(year, month, day);
                var finStr = DateValidator.FormatPartialDate(userBook.FinishedYear, userBook.FinishedMonth, userBook.FinishedDay);
                throw new ArgumentException($"Başlangıç tarihi ({startedStr}), kitabın bitirme tarihinden ({finStr}) sonra olamaz.");
            }
        }

        if (userBook.Status == ReadingStatus.DidNotFinish && userBook.DidNotFinishAt.HasValue)
        {
            if (DateValidator.IsStartedAfterDidNotFinish(year, month, day, userBook.DidNotFinishAt.Value))
            {
                var startedStr = DateValidator.FormatPartialDate(year, month, day);
                var dnfStr = DateValidator.FormatCalendarDate(userBook.DidNotFinishAt.Value);
                throw new ArgumentException($"Başlangıç tarihi ({startedStr}), kitabın bırakılma tarihinden ({dnfStr}) sonra olamaz.");
            }
        }

        // 5. Mutation-last: Entity güncelleme ve kaydetme
        SetStarted(userBook, year, month, day);
        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdateReviewAndRatingAsync(int userId, int userBookId, UpdateReviewAndRatingRequest request)
    {
        var hasRating = request.Rating.HasValue;
        var hasReview = request.Review is not null;

        if (!hasRating && !hasReview)
            throw new ArgumentException("Puan veya yorum alanlarından en az biri belirtilmelidir.");

        if (hasRating)
        {
            var rating = request.Rating!.Value;
            if (rating < 0.5m || rating > 5.0m || rating % 0.5m != 0)
                throw new ArgumentException("Puan 0.5 ile 5.0 arasında ve 0.5'in katı olmalıdır.");
        }

        if (hasReview && request.Review!.Length > 2000)
            throw new ArgumentException("Yorum en fazla 2000 karakter olabilir.");

        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        if (userBook.Status != ReadingStatus.Read)
            throw new InvalidOperationException("Yalnızca 'Okundu' (Read) durumundaki kitaplara puan veya yorum eklenebilir.");

        if (hasRating)
            userBook.Rating = request.Rating;

        if (hasReview)
            userBook.Review = string.IsNullOrWhiteSpace(request.Review) ? null : request.Review.Trim();

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> SetFavoriteAsync(int userId, int userBookId, SetFavoriteRequest request)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        // Okundu disinda favori ne eklenebilir ne kaldirilabilir: saklanan deger kitap tekrar okundu
        // oldugunda aynen geri gorunsun.
        if (userBook.Status != ReadingStatus.Read)
            throw new InvalidOperationException("Favori yalnızca 'Okundu' (Read) durumundaki kitaplarda değiştirilebilir.");

        userBook.IsFavorite = request.IsFavorite;

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    // 7.1: Arşivleme bir okuma durumu değişikliği DEĞİLDİR. ApplyStatusChange çağrılmaz;
    // yalnızca ArchivedAt yazılır, diğer tüm alanlar (durum, tarihler, puan, yorum, favori, ilerleme) aynen kalır.
    public async Task<UserBookDto> ArchiveAsync(int userId, int userBookId)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        if (userBook.ArchivedAt is not null)
            throw new InvalidOperationException("Bu kitap zaten arşivde.");

        userBook.ArchivedAt = DateTime.UtcNow;

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> RestoreAsync(int userId, int userBookId)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        if (userBook.ArchivedAt is null)
            throw new InvalidOperationException("Bu kitap arşivde değil.");

        userBook.ArchivedAt = null;

        await _userBookRepository.UpdateAsync(userBook);

        return MapToDto(userBook);
    }

    public async Task<UserBookDto> UpdatePageCountAsync(int userId, int userBookId, UpdateUserBookPageCountRequest request)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        if (request.PageCount.HasValue)
        {
            if (request.PageCount.Value < 1 || request.PageCount.Value > 10000)
            {
                throw new ArgumentException("Sayfa sayısı 1 ile 10000 arasında olmalı veya boş bırakılmalıdır.");
            }

           if (userBook.Status != ReadingStatus.Read && userBook.CurrentPage.HasValue && userBook.CurrentPage.Value > request.PageCount.Value)
            {
                throw new ArgumentException($"Yeni sayfa sayısı ({request.PageCount.Value}), mevcut ilerlemenizden ({userBook.CurrentPage.Value}) daha az olamaz.");
            }

            userBook.PageCount = request.PageCount.Value;

            if (userBook.Status == ReadingStatus.Read)
            {
                userBook.CurrentPage = request.PageCount.Value;
            }
        }
        else
        {
            // PageCount null yapılıyor (sayfa sayısı bilinmiyor)
            userBook.PageCount = null;
            // Not: Status Read olsa bile sahte değer atanmaz veya silinmez, CurrentPage mevcut değerini korur
        }

        await _userBookRepository.UpdateAsync(userBook);
        return MapToDto(userBook);
    }

    // Kullanicinin bu kitap icin sectigi tur. Yalnizca listedeki turler kabul edilir; null kullanicinin
    // secimini kaldirir ve katalogdaki tur yeniden gecerli olur. Ortak katalog degismez.
    public async Task<UserBookDto> UpdateGenreAsync(int userId, int userBookId, UpdateUserBookGenreRequest request)
    {
        var userBook = await _userBookRepository.GetByIdWithBookAsync(userBookId, userId);
        if (userBook is null)
            throw new KeyNotFoundException("Kitaplık kaydı bulunamadı.");

        EnsureNotArchived(userBook);

        if (string.IsNullOrWhiteSpace(request.Genre))
        {
            userBook.Genre = null;
        }
        else
        {
            userBook.Genre = GenreCatalog.Find(request.Genre)
                ?? throw new ArgumentException($"Geçersiz tür. Geçerli türler: {string.Join(", ", GenreCatalog.All)}.");
        }

        await _userBookRepository.UpdateAsync(userBook);
        return MapToDto(userBook);
    }

    // 7.1: Arşivli kayıtlar salt okunurdur; değiştirmek için önce geri yüklenmelidir.
    // ArchivedAt null ise hiçbir şey yapmaz, mevcut davranış birebir korunur.
    private static void EnsureNotArchived(UserBook userBook)
    {
        if (userBook.ArchivedAt is not null)
            throw new ArchivedUserBookException("Bu kitap arşivde olduğu için güncellenemez. Önce arşivden geri yükleyin.");
    }

    // Durum değişikliğinin tek merkezi: hem manuel (status endpoint'i) hem otomatik (progress endpoint'i)
    // geçişler buradan geçer. Hangi alanın ne olacağı HEDEF duruma göre belirlenir; StartedAt ve
    // CurrentPage için ayrıca KAYNAK (önceki) durum de önemlidir.
    private static void ApplyStatusChange(UserBook userBook, ReadingStatus newStatus)
    {
        // Eski durumu, Status üzerine yazılmadan ÖNCE yakalıyoruz.
        // Çünkü bazı kurallar "nereden geliyorsun?" sorusuna bağlı:
        //   - StartedAt: NotStarted/NextUp'tan Reading'e geçmek gerçek bir başlangıçtır, ama Read veya
        //     DidNotFinish'ten Reading'e dönmek yeni bir başlangıç değildir.
        //   - CurrentPage (7.4): sadece Read'den çıkışta sıfırlanır; diğer geçişlerde gerçek ilerleme korunur.
        var previousStatus = userBook.Status;

        userBook.Status = newStatus;

        // Bitirme tarihi sadece "Read" durumuna aittir: kitap Read değilse temizlenir
        if (newStatus != ReadingStatus.Read)
        {
            userBook.FinishedYear = null;
            userBook.FinishedMonth = null;
            userBook.FinishedDay = null;
        }

        // Yarım bırakma tarihi sadece "DidNotFinish" durumuna aittir
        if (newStatus != ReadingStatus.DidNotFinish)
            userBook.DidNotFinishAt = null;

        // Favori, puan ve yorum hiçbir durum geçişinde silinmez (kullanıcı verisi korunur);
        // yalnızca "Read" durumunda kullanılabilir ve gösterilir.
        // "??=" -> "null ise ata, doluysa dokunma": tarihler gereksiz yere yeniden yazılmaz
        var now = DateTime.UtcNow;
        switch (newStatus)
        {
            case ReadingStatus.NotStarted:
            case ReadingStatus.NextUp:
                // Henüz başlanmamış / sıradaki kitabın başlangıç tarihi olmaz: her kaynak durumdan temizlenir.
                // Kitap sonradan tekrar Reading olursa eski tarih geri gelmez, yeni başlangıç atanır.
                SetStarted(userBook, null, null, null);

                // 7.4: Okunmuş bir kitap tekrar okunacak listesine dönüyorsa eski "tamamlandı" sayfası kalmaz.
                // Diğer kaynak durumlarda (Reading, DidNotFinish) gerçek ilerleme korunur.
                if (previousStatus == ReadingStatus.Read)
                    userBook.CurrentPage = 0;
                break;
            case ReadingStatus.Reading:
                // Sadece gerçek bir başlangıçta (NotStarted/NextUp -> Reading) ve tarih boşsa atanır.
                // Read/DidNotFinish -> Reading'de sistem bilinmeyen bir başlangıç tarihi uydurmaz:
                // StartedAt boşsa boş kalır, doluysa korunur. Reading -> Reading'de hiç dokunulmaz.
                if (previousStatus is ReadingStatus.NotStarted or ReadingStatus.NextUp && !GetStarted(userBook).Year.HasValue)
                    SetStarted(userBook, now.Year, now.Month, now.Day, now);

                // 7.4: Okunmuş kitap yeniden okunmaya başlıyorsa sayfa ilerlemesi 0'dan başlar.
                // (DidNotFinish -> Reading'de kullanıcı kaldığı yerden devam eder, sayfa korunur.)
                if (previousStatus == ReadingStatus.Read)
                    userBook.CurrentPage = 0;
                break;
            case ReadingStatus.Read:
            {
                // Manuel veya otomatik tamamlanma tarih ataması ilgili özel metotlarda yönetilir.
                // Burada otomatik varsayılan tarih ATANMAZ; StartedAt'e de dokunulmaz.

                // 7.4 / Asama 2: Kullanıcının toplam sayfa sayısı biliniyorsa okundu kitabın sayfası toplam sayfaya eşitlenir.
                // Sayfa sayısı bilinmiyorsa (null/0) sayı uydurulmaz, CurrentPage mevcut değerini korur.
                var pageCount = userBook.PageCount;
                if (pageCount is > 0)
                    userBook.CurrentPage = pageCount;
                break;
            }
            case ReadingStatus.DidNotFinish:
                // StartedAt'e dokunulmaz (boşsa boş kalır, doluysa korunur).
                userBook.DidNotFinishAt ??= now;

                // 7.4: Read'den yarım bırakmaya dönülürse "tamamlandı" sayfası geçersizdir ama gerçek ilerleme
                // bilinmez: sıfır uydurmak yerine boş (null) bırakılır, kullanıcı isterse kendisi girer.
                if (previousStatus == ReadingStatus.Read)
                    userBook.CurrentPage = null;
                break;
        }
    }

    // Başlangıç tarihi bileşenleri. Tek doğruluk kaynağı StartedYear/Month/Day'dir. Eski bir satırda yalnızca
    // StartedAt doluysa (bileşenler yazılmamışsa) UTC takvim gününe göre TAM tarih sayılır; ikisi de boşsa bilinmiyor.
    private readonly record struct StartedParts(int? Year, int? Month, int? Day);

    private static StartedParts GetStarted(UserBook userBook)
    {
        if (userBook.StartedYear.HasValue)
            return new StartedParts(userBook.StartedYear, userBook.StartedMonth, userBook.StartedDay);

        if (userBook.StartedAt.HasValue)
        {
            var date = DateValidator.ToUtcCalendarDate(userBook.StartedAt.Value);
            return new StartedParts(date.Year, date.Month, date.Day);
        }

        return default;
    }

    // Başlangıç tarihinin tek yazım noktası (çift yazım): bileşenler yazılır; eski StartedAt YALNIZCA tam tarih
    // (yıl+ay+gün) bilindiğinde dolu olur, kısmi/bilinmeyen tarihte null olur (yapay tarih yok).
    private static void SetStarted(UserBook userBook, int? year, int? month, int? day, DateTime? exactAt = null)
    {
        userBook.StartedYear = year;
        userBook.StartedMonth = month;
        userBook.StartedDay = day;

        userBook.StartedAt = year.HasValue && month.HasValue && day.HasValue
            ? exactAt ?? new DateTime(year.Value, month.Value, day.Value, 0, 0, 0, DateTimeKind.Utc)
            : null;
    }

    // Bitirme tarihi başlangıçtan önce olamaz; karşılaştırma iki tarihin BİLİNEN ortak hassasiyetinde yapılır.
    private static void EnsureFinishedNotBeforeStarted(UserBook userBook, int? finYear, int? finMonth, int? finDay)
    {
        var started = GetStarted(userBook);
        if (!started.Year.HasValue)
            return;

        if (DateValidator.IsStartedAfterFinished(started.Year.Value, started.Month, started.Day, finYear, finMonth, finDay))
        {
            var startedStr = DateValidator.FormatPartialDate(started.Year, started.Month, started.Day);
            var finStr = DateValidator.FormatPartialDate(finYear, finMonth, finDay);
            throw new ArgumentException($"Bitirme tarihi ({finStr}), kitabın başlangıç tarihinden ({startedStr}) önce olamaz.");
        }
    }

    internal static UserBookDto MapToDto(UserBook userBook) => MapToDto(userBook, GetStarted(userBook));

    private static UserBookDto MapToDto(UserBook userBook, StartedParts started) => new()
    {
        Id = userBook.Id,
        BookId = userBook.BookId,
        Title = userBook.Book.Title,
        Author = userBook.Book.Author,
        CoverImageUrl = userBook.CustomCoverUrl ?? userBook.Book.CoverImageUrl,
        HasCustomCover = userBook.CustomCoverUrl is not null,
        Status = userBook.Status,
        IsFavorite = userBook.IsFavorite,
        Rating = userBook.Rating,
        Review = userBook.Review,
        CurrentPage = userBook.CurrentPage,
        PageCount = userBook.PageCount,
        ProgressPercentage = CalculateProgressPercentage(userBook),
        StartedAt = userBook.StartedAt,
        StartedYear = started.Year,
        StartedMonth = started.Month,
        StartedDay = started.Day,
        FinishedYear = userBook.FinishedYear,
        FinishedMonth = userBook.FinishedMonth,
        FinishedDay = userBook.FinishedDay,
        DidNotFinishAt = userBook.DidNotFinishAt,
        AddedAt = userBook.AddedAt,
        ArchivedAt = userBook.ArchivedAt,
        Genre = userBook.Genre ?? userBook.Book.Genre,
        HasCustomGenre = userBook.Genre is not null
    };

    private static double? CalculateProgressPercentage(UserBook userBook)
    {
        if (userBook.Status == ReadingStatus.Read)
            return 100;

        var pageCount = userBook.PageCount;
        if (pageCount is null or <= 0 || userBook.CurrentPage is null)
            return null;

        var percentage = (double)userBook.CurrentPage.Value / pageCount.Value * 100;

        return Math.Round(Math.Min(percentage, 100), 1);
    }
}
