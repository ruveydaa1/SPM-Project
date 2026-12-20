using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/audit-logs")]
[Authorize]
public class AuditLogController : ControllerBase
{
    private readonly IAuditLogService _auditLogService;
    private readonly IUserRepository _userRepository;

    public AuditLogController(
        IAuditLogService auditLogService,
        IUserRepository userRepository)
    {
        _auditLogService = auditLogService;
        _userRepository = userRepository;
    }

    [HttpGet]
    [Authorize(Policy = "Permission:auditlogs.view")]
    public async Task<IActionResult> GetAll()
    {
        var userIdClaim = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdClaim, out var userId))
            return Unauthorized();

        var isSuperAdmin = User.IsInRole("SuperAdmin");

        int? organizationId = null;

        if (!isSuperAdmin)
        {
            var currentUser = await _userRepository.GetByIdAsync(userId);

            if (currentUser == null || !currentUser.OrganizationId.HasValue)
                return Forbid();

            organizationId = currentUser.OrganizationId.Value;
        }

        var auditLogs = await _auditLogService.GetAllAsync(
            organizationId,
            isSuperAdmin);

        return Ok(auditLogs);
    }
}
