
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
    private readonly IFindingStatusChangeRequestService _statusChangeRequestService;

    public ApprovalsController(
        IFindingStatusChangeRequestService statusChangeRequestService)
    {
        _statusChangeRequestService = statusChangeRequestService;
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
        try
        {
            var requests = await _statusChangeRequestService.GetAllAsync(
                GetCurrentUserId(),
                IsSuperAdmin()
            );

            return Ok(requests);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("{requestId:int}/approve")]
    public async Task<IActionResult> Approve(
        int requestId,
        [FromBody] ReviewFindingStatusChangeRequestDto request)
    {
        try
        {
            await _statusChangeRequestService.ApproveAsync(
                requestId,
                GetCurrentUserId(),
                request.DecisionReason,
                IsSuperAdmin()
            );

            return Ok(new { message = "Finding status change request approved successfully." });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("{requestId:int}/reject")]
    public async Task<IActionResult> Reject(
        int requestId,
        [FromBody] ReviewFindingStatusChangeRequestDto request)
    {
        try
        {
            await _statusChangeRequestService.RejectAsync(
                requestId,
                GetCurrentUserId(),
                request.DecisionReason,
                IsSuperAdmin()
            );

            return Ok(new { message = "Finding status change request rejected successfully." });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }
}
