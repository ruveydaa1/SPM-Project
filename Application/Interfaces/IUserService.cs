using Application.DTOs;

namespace Application.Interfaces;

public interface IUserService
{
    Task<List<UserResponse>> GetUsersAsync();

    Task<UserResponse?> GetUserAsync(int id);

    Task<int> CreateUserAsync(CreateUserRequest request);

    Task UpdateUserAsync(int id, UpdateUserRequest request);

    Task UpdateMyProfileAsync(
    int userId,
    UpdateMyProfileRequest request
    );

    Task DeleteUserAsync(int id);
}