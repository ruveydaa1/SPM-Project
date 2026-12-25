using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using System.Linq;
using Application.Interfaces;
using Application.DTOs.Approval;
using Application.DTOs.Findings;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/findings")]
[Authorize]
public class FindingController : ControllerBase
{
    private readonly IFindingService _findingService;
    private readonly IAssetService _assetService;
    private readonly IFindingStatusChangeRequestService _statusChangeRequestService;

    public FindingController(
    IFindingService findingService,
    IAssetService assetService,
    IFindingStatusChangeRequestService statusChangeRequestService)
    {
        _findingService = findingService;
        _assetService = assetService;
        _statusChangeRequestService = statusChangeRequestService;
    }

    private int GetCurrentUserId()
    {
        var userIdValue = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdValue, out var userId))
            throw new UnauthorizedAccessException("Kullanıcı bilgisi bulunamadı.");

        return userId;
    }

    private bool IsSuperAdmin() => User.IsInRole("SuperAdmin");

    // Sistemdeki erişilebilir vulnerability finding'lerini getirir.
    [HttpGet]
    [Authorize(Policy = "Permission:findings.view")]
    public async Task<IActionResult> GetAll(
        [FromQuery] FindingFilterDto filters)
    {
        // User rolü tüm bulguları listeleyen endpoint'i kullanamaz.
        // Kendi asset'leri üzerinden bulgulara erişir.
        if (User.IsInRole("User"))
            return Forbid();

        List<int>? assetIds = null;

        if (!IsSuperAdmin())
        {
            var currentUserId = GetCurrentUserId();

            // Admin kendi organizasyonundaki tüm asset'leri,
            // Developer ise erişebildiği asset'leri alır.
            var assets = await _assetService.GetAssetsAsync(
                currentUserId,
                false);

            assetIds = assets
                .Select(a => a.Id)
                .ToList();
        }

        var findings = await _findingService.GetFilteredAsync(
            filters,
            assetIds);

        var result = findings
            .Select(MapToResponse)
            .ToList();

        return Ok(result);
    }

    // Belirli bir asset'in bulgularını getirir.
    [HttpGet("asset/{assetId:int}")]
    [Authorize(Policy = "Permission:findings.view")]
    public async Task<IActionResult> GetByAssetId(int assetId)
    {
        var currentUserId = GetCurrentUserId();

        var asset = await _assetService.GetAssetAsync(
            assetId,
            currentUserId,
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found or you do not have access."
            });
        }

        int? startedByUserId = User.IsInRole("User")
            ? currentUserId
            : null;

        var findings = await _findingService.GetByAssetIdAsync(
            assetId,
            startedByUserId);

        var result = findings
            .Select(MapToResponse)
            .ToList();

        return Ok(result);
    }

    // Belirli bir finding'i ID'sine göre getirir.
    [HttpGet("{id:int}")]
    [Authorize(Policy = "Permission:findings.view")]
    public async Task<IActionResult> GetById(int id)
    {
        var finding = await _findingService.GetByIdAsync(id);

        if (finding == null)
        {
            return NotFound(new
            {
                message = "Finding not found."
            });
        }

        var currentUserId = GetCurrentUserId();

        // Bütün roller için asset organizasyonu ve erişim kontrolü.
        var asset = await _assetService.GetAssetAsync(
            finding.AssetId,
            currentUserId,
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Finding not found or you do not have access."
            });
        }

        // User yalnızca kendi başlattığı taramaların bulgularını görebilir.
        if (User.IsInRole("User") &&
            finding.ScanRun?.StartedByUserId != currentUserId)
        {
            return NotFound(new
            {
                message = "Finding not found or you do not have access."
            });
        }

        return Ok(MapToResponse(finding));
    }

    // Finding durum değişikliği için onay talebi oluşturur.
    [HttpPut("{id:int}/status")]
    [Authorize(Policy = "Permission:findings.update_status")]
    public async Task<IActionResult> UpdateStatus(
    int id,
    [FromBody] CreateFindingStatusChangeRequestDto request)
    {
        try
        {
            var currentUserId = GetCurrentUserId();

            // Önce finding'in varlığını ve bağlı olduğu asset'i kontrol et.
            var existingFinding = await _findingService.GetByIdAsync(id);

            if (existingFinding == null)
            {
                return NotFound(new
                {
                    message = "Finding not found."
                });
            }

            var asset = await _assetService.GetAssetAsync(
                existingFinding.AssetId,
                currentUserId,
                IsSuperAdmin());

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Finding not found or you do not have access."
                });
            }

            // User yalnızca kendi başlattığı taramaların bulguları için
            // durum değişikliği talebi oluşturabilir.
            if (User.IsInRole("User") &&
                existingFinding.ScanRun?.StartedByUserId != currentUserId)
            {
                return NotFound(new
                {
                    message = "Finding not found or you do not have access."
                });
            }

            var statusRequest =
                await _statusChangeRequestService.CreateRequestAsync(
                    id,
                    request.RequestedStatus,
                    request.RequestReason,
                    currentUserId);

            return Ok(new
            {
                message = "Finding status change request created successfully.",
                requestId = statusRequest.Id,
                findingId = statusRequest.FindingId,
                currentStatus = statusRequest.CurrentStatus,
                requestedStatus = statusRequest.RequestedStatus,
                requestReason = statusRequest.RequestReason,
                approvalStatus = statusRequest.ApprovalStatus,
                requestedAt = statusRequest.RequestedAt
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new
            {
                message = ex.Message
            });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new
            {
                message = ex.Message
            });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new
            {
                message = ex.Message
            });
        }
    }

    // Dashboard finding özetini getirir.
    [HttpGet("dashboard-summary")]
    [Authorize(Policy = "Permission:findings.view")]
    public async Task<IActionResult> GetDashboardSummary()
    {
        List<int>? assetIds = null;
        int? startedByUserId = null;

        if (!IsSuperAdmin())
        {
            var currentUserId = GetCurrentUserId();

            // Admin kendi organizasyonundaki,
            // Developer/User erişebildikleri asset'leri görür.
            var assets = await _assetService.GetAssetsAsync(
                currentUserId,
                false);

            assetIds = assets
                .Select(a => a.Id)
                .ToList();

            // User yalnızca kendi başlattığı taramaların bulgularını görür.
            if (User.IsInRole("User"))
            {
                startedByUserId = currentUserId;
            }
        }

        var summary = await _findingService.GetDashboardSummaryAsync(
            assetIds,
            startedByUserId);

        return Ok(summary);
    }

    private static FindingResponseDto MapToResponse(
        Domain.Entities.Finding finding)
    {
        return new FindingResponseDto
        {
            Id = finding.Id,
            AssetId = finding.AssetId,
            ScanRunId = finding.ScanRunId,

            CheckId = finding.CheckId,
            Identifier = finding.Identifier,
            IdentifierType = finding.IdentifierType,
            Title = finding.Title,
            Path = finding.Path,

            StartLine = finding.StartLine,
            StartColumn = finding.StartColumn,
            EndLine = finding.EndLine,
            EndColumn = finding.EndColumn,

            Message = finding.Message,
            Category = finding.Category,
            Severity = finding.Severity,
            CvssScore = finding.CvssScore,

            PackageName = finding.PackageName,
            InstalledVersion = finding.InstalledVersion,
            FixedVersion = finding.FixedVersion,

            Status = finding.Status,
            Confidence = finding.Confidence,
            Impact = finding.Impact,
            Cwe = finding.Cwe,
            Owasp = finding.Owasp,
            VulnerabilityClass = finding.VulnerabilityClass,
            Reference = finding.Reference,

            CreatedAt = finding.CreatedAt,

            Asset = finding.Asset == null ? null : new AssetSummaryDto
            {
                Id = finding.Asset.Id,
                Name = finding.Asset.Name,
                Type = finding.Asset.Type,
                Url = finding.Asset.Url,
                Description = finding.Asset.Description,
                IsActive = finding.Asset.IsActive,
                CreatedAt = finding.Asset.CreatedAt,
                UpdatedAt = finding.Asset.UpdatedAt,
                CreatedByUserId = finding.Asset.CreatedByUserId,
                AssignedToUserId = finding.Asset.AssignedToUserId
            },

            ScanRun = finding.ScanRun == null ? null : new ScanRunSummaryDto
            {
                Id = finding.ScanRun.Id,
                AssetId = finding.ScanRun.AssetId,
                StartedByUserId = finding.ScanRun.StartedByUserId,
                Scanner = finding.ScanRun.Scanner,
                Source = finding.ScanRun.Source,
                Status = finding.ScanRun.Status,
                StartedAt = finding.ScanRun.StartedAt,
                CompletedAt = finding.ScanRun.CompletedAt,
                Error = finding.ScanRun.Error
            }
        };
    }
}
