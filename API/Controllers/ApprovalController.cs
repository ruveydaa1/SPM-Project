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

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var approvals = await _approvalService.GetAllAsync();

        return Ok(approvals);
    }

    [HttpPost("{trackingId:int}/approve")]
    public async Task<IActionResult> Approve(int trackingId)
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdClaim, out var reviewerUserId))
            return Unauthorized();

        var result = await _approvalService.ApproveAsync(
            trackingId,
            reviewerUserId);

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

        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdClaim, out var reviewerUserId))
            return Unauthorized();

        var result = await _approvalService.RejectAsync(
            trackingId,
            reviewerUserId,
            request.RejectionReason);

        if (!result)
            return NotFound(new { message = "Approval record not found." });

        return Ok(new { message = "Finding rejected successfully." });
    }
}
