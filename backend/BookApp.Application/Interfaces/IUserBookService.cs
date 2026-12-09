using BookApp.Application.DTOs.Books;
using BookApp.Application.DTOs.Library;

namespace BookApp.Application.Interfaces;

public interface IUserBookService
{
    Task<UserBookDto> AddToLibraryAsync(int userId, AddToLibraryRequest request);
    Task<PagedResponse<UserBookDto>> GetLibraryAsync(int userId, LibraryQuery query);
    Task<UserBookDto> GetByIdAsync(int userId, int userBookId);
    Task<UserBookDto> UpdateStatusAsync(int userId, int userBookId, UpdateUserBookStatusRequest request);
    Task<UserBookDto> UpdateReviewAndRatingAsync(int userId, int userBookId, UpdateReviewAndRatingRequest request);
    Task<UserBookDto> SetFavoriteAsync(int userId, int userBookId, SetFavoriteRequest request);
    Task<UserBookDto> UpdateProgressAsync(int userId, int userBookId, UpdateProgressRequest request);
    Task<UserBookDto> UpdateFinishedDateAsync(int userId, int userBookId, UpdateFinishedDateRequest request);
    Task<UserBookDto> UpdateStartedDateAsync(int userId, int userBookId, UpdateStartedDateRequest request);
    Task<UserBookDto> ArchiveAsync(int userId, int userBookId);
    Task<UserBookDto> RestoreAsync(int userId, int userBookId);
    Task<UserBookDto> UpdatePageCountAsync(int userId, int userBookId, UpdateUserBookPageCountRequest request);
    Task<UserBookDto> UpdateGenreAsync(int userId, int userBookId, UpdateUserBookGenreRequest request);
}
