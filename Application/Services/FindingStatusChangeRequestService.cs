using Application.DTOs.Approval;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class FindingStatusChangeRequestService
    : IFindingStatusChangeRequestService
{
    private readonly IFindingRepository _findingRepository;
    private readonly IFindingStatusChangeRequestRepository _requestRepository;
    private readonly IAssetService _assetService;
    private readonly IAuditLogService _auditLogService;
    private readonly IUserRepository _userRepository;

    private static readonly string[] AllowedStatuses =
    {
        "Open",
        "In Progress",
        "Resolved",
        "FalsePositive",
        "Wont Fix"
    };

    public FindingStatusChangeRequestService(
    IFindingRepository findingRepository,
    IFindingStatusChangeRequestRepository requestRepository,
    IAssetService assetService,
    IAuditLogService auditLogService,
    IUserRepository userRepository)
    {
        _findingRepository = findingRepository;
        _requestRepository = requestRepository;
        _assetService = assetService;
        _auditLogService = auditLogService;
        _userRepository = userRepository;
    }
    // Yeni durum değişikliği talebi oluşturur.
    public async Task<FindingStatusChangeRequest> CreateRequestAsync(
        int findingId,
        string requestedStatus,
        string requestReason,
        int requestedByUserId)
    {
        if (string.IsNullOrWhiteSpace(requestReason))
            throw new ArgumentException("Talep gerekçesi zorunludur.");

        if (!AllowedStatuses.Contains(requestedStatus))
            throw new ArgumentException("Geçersiz Finding durumu.");

        var finding = await _findingRepository.GetByIdAsync(findingId);

        if (finding == null)
            throw new KeyNotFoundException("Finding bulunamadı.");

        if (finding.Status == requestedStatus)
            throw new InvalidOperationException(
                "Finding zaten bu durumda.");

        if (await _requestRepository.HasPendingRequestAsync(findingId))
            throw new InvalidOperationException(
                "Bu Finding için zaten bekleyen bir durum değişikliği talebi var.");

        var request = new FindingStatusChangeRequest
        {
            FindingId = findingId,
            CurrentStatus = finding.Status,
            RequestedStatus = requestedStatus,
            RequestReason = requestReason.Trim(),
            RequestedByUserId = requestedByUserId,
            RequestedAt = DateTime.UtcNow,
            ApprovalStatus = "Pending"
        };

        await _requestRepository.AddAsync(request);
        await _requestRepository.SaveChangesAsync();

        await LogStatusChangeAsync(
            requestedByUserId,
            finding,
            "StatusChangeRequested",
            $"Durum değişikliği talebi oluşturuldu. " +
            $"Talep ID: {request.Id}. " +
            $"Mevcut durum: {request.CurrentStatus}. " +
            $"İstenen durum: {request.RequestedStatus}. " +
            $"Talep gerekçesi: {request.RequestReason}");

        return request;
    }

    // Talepleri getirir. Admin yalnızca kendi erişebildiği
    // organizasyonların asset'lerine ait talepleri görebilir.
    public async Task<List<FindingStatusChangeRequestResponseDto>> GetAllAsync(
        int currentUserId,
        bool isSuperAdmin)
    {
        var requests = await _requestRepository.GetAllAsync();

        HashSet<int>? accessibleAssetIds = null;

        if (!isSuperAdmin)
        {
            var assets = await _assetService.GetAssetsAsync(
                currentUserId,
                false);

            accessibleAssetIds = assets
                .Select(a => a.Id)
                .ToHashSet();
        }

        return requests
            .Where(r =>
                r.Finding != null &&
                (isSuperAdmin ||
                 accessibleAssetIds!.Contains(r.Finding.AssetId)))
            .Select(r => new FindingStatusChangeRequestResponseDto
            {
                Id = r.Id,

                FindingId = r.FindingId,
                AssetId = r.Finding!.AssetId,
                AssetName = r.Finding.Asset?.Name,

                Title = r.Finding.Title,
                Severity = r.Finding.Severity,
                Category = r.Finding.Category,
                Path = r.Finding.Path,
                Scanner = r.Finding.ScanRun?.Scanner,

                CurrentStatus = r.CurrentStatus,
                RequestedStatus = r.RequestedStatus,
                RequestReason = r.RequestReason,

                RequestedByUserId = r.RequestedByUserId,
                RequestedByName = r.RequestedByUser == null
                    ? null
                    : $"{r.RequestedByUser.FirstName} {r.RequestedByUser.LastName}".Trim(),
                RequestedAt = r.RequestedAt,

                ApprovalStatus = r.ApprovalStatus,

                ReviewedByUserId = r.ReviewedByUserId,
                ReviewedByName = r.ReviewedByUser == null
                    ? null
                    : $"{r.ReviewedByUser.FirstName} {r.ReviewedByUser.LastName}".Trim(),
                ReviewedAt = r.ReviewedAt,

                DecisionReason = r.DecisionReason
            })
            .ToList();
    }

    // Talebi onaylar ve ilgili Finding'in durumunu günceller.
    public async Task ApproveAsync(
        int requestId,
        int reviewerUserId,
        string decisionReason,
        bool isSuperAdmin)
    {
        if (string.IsNullOrWhiteSpace(decisionReason))
            throw new ArgumentException("Karar gerekçesi zorunludur.");

        var request = await _requestRepository.GetByIdAsync(requestId);

        if (request == null)
            throw new KeyNotFoundException("Talep bulunamadı.");

        await EnsureAccessAsync(request, reviewerUserId, isSuperAdmin);

        if (request.ApprovalStatus != "Pending")
            throw new InvalidOperationException(
                "Bu talep daha önce değerlendirilmiş.");

        if (request.Finding == null)
            throw new InvalidOperationException(
                "Talebe ait Finding bulunamadı.");

        if (request.Finding.Status != request.CurrentStatus)
            throw new InvalidOperationException(
                "Finding'in mevcut durumu değişmiş. Bu talep artık onaylanamaz.");

        request.Finding.Status = request.RequestedStatus;
        request.ApprovalStatus = "Approved";
        request.ReviewedByUserId = reviewerUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.DecisionReason = decisionReason.Trim();

        await _requestRepository.SaveChangesAsync();

        await LogStatusChangeAsync(
            reviewerUserId,
            request.Finding!,
            "StatusChangeApproved",
            $"Durum değişikliği talebi onaylandı. " +
            $"Talep ID: {request.Id}. " +
            $"Eski durum: {request.CurrentStatus}. " +
            $"Yeni durum: {request.RequestedStatus}. " +
            $"Talep gerekçesi: {request.RequestReason}. " +
            $"Karar gerekçesi: {request.DecisionReason}");
    }

    // Talebi reddeder. Finding'in mevcut durumuna dokunmaz.
    public async Task RejectAsync(
        int requestId,
        int reviewerUserId,
        string decisionReason,
        bool isSuperAdmin)
    {
        if (string.IsNullOrWhiteSpace(decisionReason))
            throw new ArgumentException("Karar gerekçesi zorunludur.");

        var request = await _requestRepository.GetByIdAsync(requestId);

        if (request == null)
            throw new KeyNotFoundException("Talep bulunamadı.");

        await EnsureAccessAsync(request, reviewerUserId, isSuperAdmin);

        if (request.ApprovalStatus != "Pending")
            throw new InvalidOperationException(
                "Bu talep daha önce değerlendirilmiş.");

        request.ApprovalStatus = "Rejected";
        request.ReviewedByUserId = reviewerUserId;
        request.ReviewedAt = DateTime.UtcNow;
        request.DecisionReason = decisionReason.Trim();

        await _requestRepository.SaveChangesAsync();

        await LogStatusChangeAsync(
            reviewerUserId,
            request.Finding!,
            "StatusChangeRejected",
            $"Durum değişikliği talebi reddedildi. " +
            $"Talep ID: {request.Id}. " +
            $"Mevcut durum: {request.CurrentStatus}. " +
            $"İstenen durum: {request.RequestedStatus}. " +
            $"Talep gerekçesi: {request.RequestReason}. " +
            $"Karar gerekçesi: {request.DecisionReason}");
        }

    // Admin'in başka organizasyona ait bir talebi
    // ID üzerinden değerlendirmesini engeller.
    private async Task EnsureAccessAsync(
        FindingStatusChangeRequest request,
        int currentUserId,
        bool isSuperAdmin)
    {
        if (request.Finding == null)
            throw new InvalidOperationException(
                "Talebe ait Finding bulunamadı.");

        if (isSuperAdmin)
            return;

        var assets = await _assetService.GetAssetsAsync(
            currentUserId,
            false);

        var hasAccess = assets.Any(
            a => a.Id == request.Finding.AssetId);

        if (!hasAccess)
            throw new UnauthorizedAccessException(
                "Bu talebi değerlendirme yetkiniz bulunmuyor.");
    }

    // Finding durum değişikliği işlemlerini audit log'a kaydeder.
    private async Task LogStatusChangeAsync(
        int userId,
        Finding finding,
        string action,
        string description)
    {
        var user = await _userRepository.GetByIdAsync(userId);

        var userName = user == null
            ? "Unknown User"
            : $"{user.FirstName} {user.LastName}".Trim();

        await _auditLogService.LogAsync(
            userId,
            userName,
            action,
            "Finding",
            finding.Id,
            finding.Title,
            description,
            finding.Asset?.OrganizationId);
    }
}
