using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;
using Microsoft.Extensions.Logging;
namespace Application.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IOrganizationRepository _organizationRepository;
    private readonly ILogger<UserService> _logger;
    private readonly IEmailService _emailService;


    public UserService(
        IUserRepository userRepository,
        IEmailService emailService,
        ILogger<UserService> logger,
        IOrganizationRepository organizationRepository)
    {
        _userRepository = userRepository;
        _emailService = emailService;
        _logger = logger;
        _organizationRepository = organizationRepository;

    }

    public async Task<List<UserResponse>> GetUsersAsync(
    int currentUserId,
    bool isSuperAdmin)
    {
        List<User> users;

        if (isSuperAdmin)
        {
            users = await _userRepository.GetAllAsync();
        }
        else
        {
            var organizationId = await GetCurrentOrganizationIdAsync(currentUserId);
            users = await _userRepository.GetAllByOrganizationAsync(organizationId);
        }

        return users.Select(MapToUserResponse).ToList();
    }

    public async Task<UserResponse?> GetUserAsync(
    int id,
    int currentUserId,
    bool isSuperAdmin)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
            return null;

        if (!isSuperAdmin)
        {
            var organizationId = await GetCurrentOrganizationIdAsync(currentUserId);

            if (user.OrganizationId != organizationId)
                return null;
        }

        return MapToUserResponse(user);
    }

    public async Task<int> CreateUserAsync(
    CreateUserRequest request,
    int currentUserId,
    bool isSuperAdmin)
    {
        if (await _userRepository.EmailExistsAsync(request.Email))
            throw new InvalidOperationException(
                "This email address is already in use."
            );

        if (request.Role.Equals("SuperAdmin", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException(
                "The SuperAdmin role cannot be assigned to a new user."
            );

        int organizationId;

        if (isSuperAdmin)
        {
            if (!request.OrganizationId.HasValue)
                throw new InvalidOperationException(
                    "An organization must be selected."
                );

            organizationId = request.OrganizationId.Value;
        }
        else
        {
            organizationId = await GetCurrentOrganizationIdAsync(currentUserId);
        }

        var organization = await _organizationRepository.GetByIdAsync(organizationId);

        if (organization == null || !organization.IsActive)
            throw new InvalidOperationException(
                "The selected organization is inactive or unavailable."
            );

        var role = await _userRepository.GetRoleByNameAsync(request.Role);

        if (role == null)
            throw new InvalidOperationException(
                "The specified role was not found."
            );

        var user = new User
        {
            FirstName = request.FirstName,
            LastName = request.LastName,
            Email = request.Email,
            OrganizationId = organizationId,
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

    public async Task UpdateUserAsync(
    int id,
    UpdateUserRequest request,
    int currentUserId,
    bool isSuperAdmin)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
            throw new InvalidOperationException("User not found.");

        if (!isSuperAdmin)
        {
            var organizationId = await GetCurrentOrganizationIdAsync(currentUserId);

            if (user.OrganizationId != organizationId)
                throw new InvalidOperationException("User not found.");
        }

        if (await _userRepository.EmailExistsAsync(request.Email) &&
            !string.Equals(user.Email, request.Email, StringComparison.OrdinalIgnoreCase))
        {
            throw new InvalidOperationException(
                "This email address is already in use."
            );
        }

        if (request.Role.Equals("SuperAdmin", StringComparison.OrdinalIgnoreCase))
            throw new InvalidOperationException(
                "The SuperAdmin role cannot be assigned."
            );

        var role = await _userRepository.GetRoleByNameAsync(request.Role);

        if (role == null)
            throw new InvalidOperationException("The specified role was not found.");

        user.FirstName = request.FirstName;
        user.LastName = request.LastName;
        user.Email = request.Email;
        user.IsActive = request.IsActive;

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

        if (!string.IsNullOrWhiteSpace(request.NewPassword))
        {
            if (request.NewPassword.Length < 8)
                throw new InvalidOperationException(
                    "Password must be at least 8 characters long."
                );

            user.PasswordHash = BCrypt.Net.BCrypt.HashPassword(request.NewPassword);
        }

        await _userRepository.UpdateAsync(user);
        await _userRepository.SaveChangesAsync();

        var existingRoles = user.UserRoles.ToList();

        if (existingRoles.Count > 0)
        {
            _userRepository.RemoveUserRoles(existingRoles);
            await _userRepository.SaveChangesAsync();
        }

        await _userRepository.AddUserRoleAsync(new UserRole
        {
            UserId = user.Id,
            RoleId = role.Id
        });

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

    private async Task<int> GetCurrentOrganizationIdAsync(int currentUserId)
    {
        var currentUser = await _userRepository.GetByIdAsync(currentUserId);

        if (currentUser?.OrganizationId == null)
            throw new InvalidOperationException(
                "Your account is not assigned to an organization."
            );

        var organization = await _organizationRepository.GetByIdAsync(
            currentUser.OrganizationId.Value
        );

        if (organization == null || !organization.IsActive)
            throw new InvalidOperationException(
                "Your organization is inactive or unavailable."
            );

        return organization.Id;
    }


    public async Task DeleteUserAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var user = await _userRepository.GetByIdAsync(id);

        if (user == null)
            throw new InvalidOperationException("User not found.");

        // Kullanıcı kendi hesabını silemez.
        if (id == currentUserId)
            throw new InvalidOperationException(
                "You cannot delete your own account."
            );

        // SuperAdmin hesabı silinemez.
        if (user.UserRoles.Any(ur =>
            ur.Role.Name.Equals(
                "SuperAdmin",
                StringComparison.OrdinalIgnoreCase)))
        {
            throw new InvalidOperationException(
                "SuperAdmin accounts cannot be deleted."
            );
        }

        // SuperAdmin dışındaki kullanıcılar yalnızca
        // kendi organizasyonlarındaki kullanıcıları silebilir.
        if (!isSuperAdmin)
        {
            var organizationId =
                await GetCurrentOrganizationIdAsync(currentUserId);

            if (user.OrganizationId != organizationId)
                throw new InvalidOperationException("User not found.");
        }

        await _userRepository.DeleteAsync(user);
        await _userRepository.SaveChangesAsync();
    }

    private static UserResponse MapToUserResponse(User user)
    {
        return new UserResponse
        {
            Id = user.Id,
            FirstName = user.FirstName,
            LastName = user.LastName,
            Email = user.Email,
            IsActive = user.IsActive,
            CreatedAt = user.CreatedAt,
            UpdatedAt = user.UpdatedAt,
            OrganizationId = user.OrganizationId,
            OrganizationName = user.Organization?.Name,
            Roles = user.UserRoles
                .Select(ur => ur.Role.Name)
                .ToList()
        };
    }
}