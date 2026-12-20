using System.Security.Claims;
using Application.DTOs.Approval;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/approvals")]
[Authorize(Roles = "SuperAdmin,Admin")]
public class ApprovalsController : ControllerBase
{
    private readonly IApprovalService _approvalService;

    public ApprovalsController(IApprovalService approvalService)
    {
        _approvalService = approvalService;
    }

    private int GetCurrentUserId()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdClaim, out var userId))
            throw new UnauthorizedAccessException("Invalid user information.");

        return userId;
    }

    private bool IsSuperAdmin()
    {
        return User.IsInRole("SuperAdmin");
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var approvals = await _approvalService.GetAllAsync(
            GetCurrentUserId(),
            IsSuperAdmin()
        );

        return Ok(approvals);
    }

    [HttpPost("{trackingId:int}/approve")]
    public async Task<IActionResult> Approve(int trackingId)
    {
        var result = await _approvalService.ApproveAsync(
            trackingId,
            GetCurrentUserId(),
            IsSuperAdmin()
        );

        if (!result)
            return NotFound(new { message = "Approval record not found." });

        return Ok(new { message = "Finding approved successfully." });
    }

    [HttpPost("{trackingId:int}/reject")]
    public async Task<IActionResult> Reject(
        int trackingId,
        [FromBody] RejectApprovalRequestDto request)
    {
        if (string.IsNullOrWhiteSpace(request.RejectionReason))
            return BadRequest(new { message = "Rejection reason is required." });

        var result = await _approvalService.RejectAsync(
            trackingId,
            GetCurrentUserId(),
            request.RejectionReason,
            IsSuperAdmin()
        );

        if (!result)
            return NotFound(new { message = "Approval record not found." });

        return Ok(new { message = "Finding rejected successfully." });
    }
}
