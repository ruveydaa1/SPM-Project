using Application.DTOs.Approval;
using Application.Interfaces;

namespace Application.Services;

public class ApprovalService : IApprovalService
{
    private readonly IApprovalRepository _approvalRepository;
    private readonly IUserRepository _userRepository;
    private readonly IAuditLogService _auditLogService;
    private readonly IAssetService _assetService;

    public ApprovalService(
        IApprovalRepository approvalRepository,
        IUserRepository userRepository,
        IAuditLogService auditLogService,
        IAssetService assetService)
    {
        _approvalRepository = approvalRepository;
        _userRepository = userRepository;
        _auditLogService = auditLogService;
        _assetService = assetService;
    }

    public async Task<IReadOnlyList<ApprovalResponseDto>> GetAllAsync(
        int currentUserId,
        bool isSuperAdmin)
    {
        var trackings = await _approvalRepository.GetAllWithDetailsAsync();

        if (!isSuperAdmin)
        {
            var accessibleAssets = await _assetService.GetAssetsAsync(
                currentUserId,
                false
            );

            var accessibleAssetIds = accessibleAssets
                .Select(a => a.Id)
                .ToHashSet();

            trackings = trackings
                .Where(ft => accessibleAssetIds.Contains(ft.AssetId))
                .ToList();
        }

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
        int reviewerUserId,
        bool isSuperAdmin)
    {
        var tracking = await _approvalRepository.GetByIdAsync(trackingId);

        if (tracking == null)
            return false;

        // İlgili Asset üzerinde erişim kontrolü.
        var asset = await _assetService.GetAssetAsync(
            tracking.AssetId,
            reviewerUserId,
            isSuperAdmin
        );

        if (asset == null)
            return false;

        tracking.ApprovalStatus = "Approved";
        tracking.ReviewedByUserId = reviewerUserId;
        tracking.ReviewedAt = DateTime.UtcNow;
        tracking.RejectionReason = null;

        await _approvalRepository.SaveChangesAsync();

        await WriteAuditLogAsync(
            reviewerUserId,
            tracking.Id,
            "Approval Approved",
            $"Finding tracking #{tracking.Id} was approved.",
            asset.OrganizationId

        );

        return true;
    }

    public async Task<bool> RejectAsync(
        int trackingId,
        int reviewerUserId,
        string rejectionReason,
        bool isSuperAdmin)
    {
        if (string.IsNullOrWhiteSpace(rejectionReason))
            throw new ArgumentException("Rejection reason is required.");

        var tracking = await _approvalRepository.GetByIdAsync(trackingId);

        if (tracking == null)
            return false;

        // İlgili Asset üzerinde erişim kontrolü.
        var asset = await _assetService.GetAssetAsync(
            tracking.AssetId,
            reviewerUserId,
            isSuperAdmin
        );

        if (asset == null)
            return false;

        tracking.ApprovalStatus = "Rejected";
        tracking.ReviewedByUserId = reviewerUserId;
        tracking.ReviewedAt = DateTime.UtcNow;
        tracking.RejectionReason = rejectionReason.Trim();

        await _approvalRepository.SaveChangesAsync();

        await WriteAuditLogAsync(
            reviewerUserId,
            tracking.Id,
            "Approval Rejected",
            $"Finding tracking #{tracking.Id} was rejected. Reason: {tracking.RejectionReason}",
            asset.OrganizationId
        );

        return true;
    }

    private async Task WriteAuditLogAsync(
    int reviewerUserId,
    int trackingId,
    string action,
    string description,
    int organizationId)
    {
        var reviewer = await _userRepository.GetByIdAsync(reviewerUserId);

        var reviewerName = reviewer != null
            ? $"{reviewer.FirstName} {reviewer.LastName}"
            : "System";

        await _auditLogService.LogAsync(
            reviewerUserId,
            reviewerName,
            action,
            "FindingTracking",
            trackingId,
            $"Finding Tracking #{trackingId}",
            description,
            organizationId
        );
    }
}
