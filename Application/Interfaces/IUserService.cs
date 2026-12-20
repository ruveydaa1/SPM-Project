using Application.DTOs;

namespace Application.Interfaces;

public interface IUserService
{
    Task<List<UserResponse>> GetUsersAsync(int currentUserId, bool isSuperAdmin);

    Task<UserResponse?> GetUserAsync(int id, int currentUserId, bool isSuperAdmin);

    Task<int> CreateUserAsync(
        CreateUserRequest request,
        int currentUserId,
        bool isSuperAdmin);

    Task UpdateUserAsync(
        int id,
        UpdateUserRequest request,
        int currentUserId,
        bool isSuperAdmin);

    Task UpdateMyProfileAsync(
        int userId,
        UpdateMyProfileRequest request);

    Task DeleteUserAsync(int id, int currentUserId, bool isSuperAdmin);
}