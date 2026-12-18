using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Microsoft.Extensions.Logging;
namespace Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly ILogger<UserService> _logger;
    private readonly IEmailService _emailService;

    public UserService(
        IUserRepository userRepository,
        IEmailService emailService,
        ILogger<UserService> logger)
    {
        _userRepository = userRepository;
        _emailService = emailService;
        _logger = logger;
    }

    public async Task<List<UserResponse>> GetUsersAsync()
    {
        var users = await _userRepository.GetAllAsync();

        return users.Select(u => new UserResponse
        {
            Id = u.Id,
            FirstName = u.FirstName,
            LastName = u.LastName,
            Email = u.Email,
            IsActive = u.IsActive,
            CreatedAt = u.CreatedAt,
            UpdatedAt = u.UpdatedAt,
            Roles = u.UserRoles
                .Select(ur => ur.Role.Name)
                .ToList()
        }).ToList();
    }

    public async Task<UserResponse?> GetUserAsync(int id)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
        {
            return null;
        }

        return new UserResponse
        {
            Id = user.Id,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = user.Email,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
            UpdatedAt = user.UpdatedAt,
            Roles = user.UserRoles
                .Select(ur => ur.Role.Name)
                .ToList()
        };
    }

    public async Task<int> CreateUserAsync(CreateUserRequest request)
    {
        var emailExists = await _userRepository.EmailExistsAsync(request.Email);

        if (emailExists)
        {
            throw new InvalidOperationException(
                "This email address is already in use."
            );
        }

        if (request.Role.Equals("SuperAdmin", StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "The SuperAdmin role cannot be assigned to a new user."
            );
        }

        var role = await _userRepository.GetRoleByNameAsync(request.Role);

        if (role == null)
        {
            throw new InvalidOperationException(
                "The specified role was not found."
            );
        }

        var user = new User
        {
            FirstName = request.FirstName,
            LastName = request.LastName,
            Email = request.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.Password),
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        await _userRepository.AddAsync(user);

        await _userRepository.SaveChangesAsync();

        var userRole = new UserRole
        {
            UserId = user.Id,
            RoleId = role.Id
        };

        await _userRepository.AddUserRoleAsync(userRole);

        await _userRepository.SaveChangesAsync();

        try
        {
            await _emailService.SendWelcomeEmailAsync(
                user.Email,
                user.FirstName,
                user.LastName
            );
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "User {UserId} was created successfully, but the welcome email could not be sent.",
                user.Id
            );
        }
        return user.Id;
    }

    public async Task UpdateUserAsync(int id, UpdateUserRequest request)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
        {
            throw new InvalidOperationException(
                "User not found."
            );
        }

        var emailExists = await _userRepository.EmailExistsAsync(request.Email);

        if (emailExists && user.Email != request.Email)
        {
            throw new InvalidOperationException(
                "This email address is already in use."
            );
        }

        var role = await _userRepository.GetRoleByNameAsync(request.Role);

        if (role == null)
        {
            throw new InvalidOperationException(
                "The specified role was not found."
            );
        }

        user.FirstName = request.FirstName;
        user.LastName = request.LastName;
        user.Email = request.Email;
        user.IsActive = request.IsActive;

        // Yeni parola girilmişse güncelle
        if (!string.IsNullOrWhiteSpace(request.NewPassword))
        {
            if (request.NewPassword.Length < 8)
            {
                throw new InvalidOperationException(
                    "Password must be at least 8 characters long."
                );
            }

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(
                request.NewPassword
            );
        }

        user.CreatedAt = DateTime.SpecifyKind(
            user.CreatedAt,
            DateTimeKind.Utc
        );

        user.UpdatedAt = DateTime.UtcNow;

        // Kullanici bilgilerini güncelle
        await _userRepository.UpdateAsync(user);
        await _userRepository.SaveChangesAsync();

        // Mevcut rol ilişkilerini kaldır
        var existingRoles = user.UserRoles.ToList();

        if (existingRoles.Count > 0)
        {
            _userRepository.RemoveUserRoles(existingRoles);
            await _userRepository.SaveChangesAsync();
        }

        // Yeni rol ilişkisini oluştur
        var newUserRole = new UserRole
        {
            UserId = user.Id,
            RoleId = role.Id
        };

        await _userRepository.AddUserRoleAsync(newUserRole);
        await _userRepository.SaveChangesAsync();
    }

    public async Task UpdateMyProfileAsync(
    int userId,
    UpdateMyProfileRequest request)
    {
        var user = await _userRepository.GetByIdAsync(userId);

        if (user == null)
        {
            throw new InvalidOperationException("User not found.");
        }

        var emailExists = await _userRepository.EmailExistsAsync(request.Email);

        if (emailExists &&
            !string.Equals(user.Email, request.Email, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "This email address is already in use."
            );
        }

        user.FirstName = request.FirstName;
        user.LastName = request.LastName;
        user.Email = request.Email;

        // PostgreSQL timestamp with time zone için UTC olarak işaretle.
        user.CreatedAt = DateTime.SpecifyKind(
            user.CreatedAt,
            DateTimeKind.Utc
        );

        if (user.PasswordResetTokenExpiresAt.HasValue)
        {
            user.PasswordResetTokenExpiresAt = DateTime.SpecifyKind(
                user.PasswordResetTokenExpiresAt.Value,
                DateTimeKind.Utc
            );
        }

        user.UpdatedAt = DateTime.UtcNow;

        await _userRepository.UpdateAsync(user);
        await _userRepository.SaveChangesAsync();
    }

    public async Task DeleteUserAsync(int id)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
        {
            throw new InvalidOperationException(
                "User not found."
            );
        }

        await _userRepository.DeleteAsync(user);
        await _userRepository.SaveChangesAsync();
    }
}