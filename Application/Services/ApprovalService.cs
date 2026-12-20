using Application.DTOs.Approval;
using Application.Interfaces;

namespace Application.Services;

public class ApprovalService : IApprovalService
{
    private readonly IApprovalRepository _approvalRepository;
    private readonly IUserRepository _userRepository;
    private readonly IAuditLogService _auditLogService;

    public ApprovalService(
    IApprovalRepository approvalRepository,
    IUserRepository userRepository,
    IAuditLogService auditLogService)
    {
        _approvalRepository = approvalRepository;
        _userRepository = userRepository;
        _auditLogService = auditLogService;
    }

    public async Task<IReadOnlyList<ApprovalResponseDto>> GetAllAsync()
    {
        var trackings = await _approvalRepository.GetAllWithDetailsAsync();

        return trackings.Select(ft =>
        {
            var latestFinding = ft.Findings
                .OrderByDescending(f => f.CreatedAt)
                .ThenByDescending(f => f.Id)
                .FirstOrDefault();

            return new ApprovalResponseDto
            {
                TrackingId = ft.Id,
                AssetId = ft.AssetId,

                ApprovalStatus = ft.ApprovalStatus,

                ReviewedByUserId = ft.ReviewedByUserId,
                ReviewedByUserName = ft.ReviewedByUser != null
                    ? $"{ft.ReviewedByUser.FirstName} {ft.ReviewedByUser.LastName}"
                    : null,
                AssetName = ft.Asset?.Name ?? "Unknown",
                OccurrenceType = latestFinding?.OccurrenceType ?? "Unknown",
                ReviewedAt = ft.ReviewedAt,
                RejectionReason = ft.RejectionReason,

                FirstSeenAt = ft.FirstSeenAt,
                LastSeenAt = ft.LastSeenAt,
                OccurrenceCount = ft.Findings.Count,

                LatestFindingId = latestFinding?.Id ?? 0,
                Title = latestFinding?.Title ?? "Unknown",
                Severity = latestFinding?.Severity ?? "Unknown",
                Category = latestFinding?.Category,
                Path = latestFinding?.Path,
                Scanner = latestFinding?.ScanRun?.Scanner
            };
        }).ToList();
    }


    public async Task<bool> ApproveAsync(
        int trackingId,
        int reviewerUserId)
    {
        var tracking = await _approvalRepository.GetByIdAsync(trackingId);

        if (tracking == null)
            return false;

        tracking.ApprovalStatus = "Approved";
        tracking.ReviewedByUserId = reviewerUserId;
        tracking.ReviewedAt = DateTime.UtcNow;
        tracking.RejectionReason = null;

        await _approvalRepository.SaveChangesAsync();

        var reviewer = await _userRepository.GetByIdAsync(reviewerUserId);

        var reviewerName = reviewer != null
            ? $"{reviewer.FirstName} {reviewer.LastName}"
            : "System";

        await _auditLogService.LogAsync(
            reviewerUserId,
            reviewerName,
            "Approval Approved",
            "FindingTracking",
            tracking.Id,
            $"Finding Tracking #{tracking.Id}",
            $"Finding tracking #{tracking.Id} was approved.");

        return true;
    }


    public async Task<bool> RejectAsync(
        int trackingId,
        int reviewerUserId,
        string rejectionReason)
    {
        if (string.IsNullOrWhiteSpace(rejectionReason))
            throw new ArgumentException("Rejection reason is required.");

        var tracking = await _approvalRepository.GetByIdAsync(trackingId);

        if (tracking == null)
            return false;

        tracking.ApprovalStatus = "Rejected";
        tracking.ReviewedByUserId = reviewerUserId;
        tracking.ReviewedAt = DateTime.UtcNow;
        tracking.RejectionReason = rejectionReason.Trim();

        await _approvalRepository.SaveChangesAsync();

        var reviewer = await _userRepository.GetByIdAsync(reviewerUserId);

        var reviewerName = reviewer != null
            ? $"{reviewer.FirstName} {reviewer.LastName}"
            : "System";

        await _auditLogService.LogAsync(
            reviewerUserId,
            reviewerName,
            "Approval Rejected",
            "FindingTracking",
            tracking.Id,
            $"Finding Tracking #{tracking.Id}",
            $"Finding tracking #{tracking.Id} was rejected. Reason: {tracking.RejectionReason}");

        return true;
    }
}
