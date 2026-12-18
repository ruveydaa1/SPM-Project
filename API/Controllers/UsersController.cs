using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Application.DTOs;
using Application.Interfaces;
using System.Security.Claims;
namespace UserManagement.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;
    private readonly IAuditLogService _auditLogService;
    private readonly IUserRepository _userRepository;

    public UsersController(
        IUserService userService,
        IUserRepository userRepository,
        IAuditLogService auditLogService)
    {
        _userService = userService;
        _userRepository = userRepository;
        _auditLogService = auditLogService;
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(userId, out var parsedUserId)
            ? parsedUserId
            : null;
    }

    private async Task<string> GetCurrentUserNameAsync()
    {
        var userId = GetCurrentUserId();

        if (userId == null)
            return "System";

        var user = await _userRepository.GetByIdAsync(userId.Value);

        return user == null
            ? "System"
            : $"{user.FirstName} {user.LastName}";
    }

    // GET: api/users
    [HttpGet]
    [Authorize(Policy = "Permission:users.view")]
    public async Task<IActionResult> GetUsers()
    {
        var users = await _userService.GetUsersAsync();

        return Ok(users);
    }

    // GET: api/users/1
    [HttpGet("{id}")]
    [Authorize(Policy = "Permission:users.view")]
    public async Task<IActionResult> GetUser(int id)
    {
        var user = await _userService.GetUserAsync(id);

        if (user == null)
        {
            return NotFound(new
            {
                message = "User not found."
            });
        }

        return Ok(user);
    }

    // POST: api/users
    [Authorize(Roles = "SuperAdmin,Admin")]
    [Authorize(Policy = "Permission:users.manage")]
    [HttpPost]
    public async Task<IActionResult> CreateUser(
        CreateUserRequest request)
    {
        try
        {
            var userId = await _userService.CreateUserAsync(request);

            var createdUser = await _userRepository.GetByIdAsync(userId);

            var entityName = createdUser == null
                ? $"User #{userId}"
                : $"{createdUser.FirstName} {createdUser.LastName}";

            await _auditLogService.LogAsync(
                GetCurrentUserId(),
                await GetCurrentUserNameAsync(),
                "User Created",
                "User",
                userId,
                entityName,
                $"User '{entityName}' was created."
            );

            return Ok(new
            {
                message = "User created successfully.",
                userId
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new
            {
                message = ex.Message
            });
        }
    }

    // PUT: api/users/1
    [Authorize(Roles = "SuperAdmin,Admin")]
    [Authorize(Policy = "Permission:users.manage")]
    [HttpPut("{id}")]
    public async Task<IActionResult> UpdateUser(
        int id,
        UpdateUserRequest request)
    {
        try
        {
            await _userService.UpdateUserAsync(id, request);

            var updatedUser = await _userRepository.GetByIdAsync(id);

            var entityName = updatedUser == null
                ? $"User #{id}"
                : $"{updatedUser.FirstName} {updatedUser.LastName}";

            await _auditLogService.LogAsync(
                GetCurrentUserId(),
                await GetCurrentUserNameAsync(),
                "User Updated",
                "User",
                id,
                entityName,
                $"User '{entityName}' was updated."
            );

            return Ok(new
            {
                message = "User updated successfully."
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new
            {
                message = ex.Message
            });
        }
    }

    // PUT: api/users/me
    [HttpPut("me")]
    public async Task<IActionResult> UpdateMyProfile(
        UpdateMyProfileRequest request)
    {
        try
        {
            var userId = GetCurrentUserId();

            if (userId == null)
            {
                return Unauthorized();
            }

            await _userService.UpdateMyProfileAsync(userId.Value, request);

            var updatedUser = await _userRepository.GetByIdAsync(userId.Value);

            var entityName = updatedUser == null
                ? $"User #{userId.Value}"
                : $"{updatedUser.FirstName} {updatedUser.LastName}";

            await _auditLogService.LogAsync(
                userId,
                await GetCurrentUserNameAsync(),
                "Profile Updated",
                "User",
                userId.Value,
                entityName,
                $"User '{entityName}' updated their profile."
            );

            return Ok(new
            {
                message = "Profile updated successfully."
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // DELETE: api/users/1
    [Authorize(Roles = "SuperAdmin,Admin")]
    [Authorize(Policy = "Permission:users.manage")]
    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteUser(int id)
    {
        try
        {
            var deletedUser = await _userRepository.GetByIdAsync(id);

            var entityName = deletedUser == null
                ? $"User #{id}"
                : $"{deletedUser.FirstName} {deletedUser.LastName}";

            await _userService.DeleteUserAsync(id);

            await _auditLogService.LogAsync(
                GetCurrentUserId(),
                await GetCurrentUserNameAsync(),
                "User Deleted",
                "User",
                id,
                entityName,
                $"User '{entityName}' was deleted."
            );

            return Ok(new
            {
                message = "User deleted successfully."
            });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new
            {
                message = ex.Message
            });
        }

    }
}