
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Application.DTOs.Assets;
using Application.DTOs.Scan;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Services;
using Infrastructure.Persistence;
using System.Security.Claims;
using Hangfire;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class AssetsController : ControllerBase
{
    private readonly IAssetService _assetService;
    private readonly IUserRepository _userRepository;
    private readonly IIntegrationService _integrationService;
    private readonly IScanRunRepository _scanRunRepository;
    private readonly KafkaScanProducer _kafkaScanProducer;
    private readonly IAuditLogService _auditLogService;
    private readonly IScanRunService _scanRunService;
    private readonly AppDbContext _dbContext;

    public AssetsController(
        IAssetService assetService,
        IUserRepository userRepository,
        IIntegrationService integrationService,
        IScanRunRepository scanRunRepository,
        KafkaScanProducer kafkaScanProducer,
        IScanRunService scanRunService,
        AppDbContext dbContext,
        IAuditLogService auditLogService)
    {
        _assetService = assetService;
        _userRepository = userRepository;
        _integrationService = integrationService;
        _scanRunRepository = scanRunRepository;
        _kafkaScanProducer = kafkaScanProducer;
        _scanRunService = scanRunService;
        _dbContext = dbContext;
        _auditLogService = auditLogService;
    }

    private int GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userId, out var id))
        {
            throw new UnauthorizedAccessException(
                "Kullanıcı bilgisi bulunamadı.");
        }

        return id;
    }

    private bool IsSuperAdmin()
    {
        return User.IsInRole("SuperAdmin");
    }

    private async Task<string> GetCurrentUserNameAsync()
    {
        var user = await _userRepository.GetByIdAsync(GetCurrentUserId());

        return user == null
            ? "System"
            : $"{user.FirstName} {user.LastName}";
    }

    private async Task<IActionResult?> ValidateScannerAsync(string? scanner)
    {
        if (string.IsNullOrWhiteSpace(scanner))
        {
            return BadRequest(new
            {
                message = "Please select a scanner."
            });
        }

        var integrations = await _integrationService.GetAllAsync();

        var integration = integrations.FirstOrDefault(
            i => string.Equals(
                i.Name,
                scanner.Trim(),
                StringComparison.OrdinalIgnoreCase));

        if (integration == null)
        {
            return BadRequest(new
            {
                message = "Unsupported scanner. Please select a valid scanner."
            });
        }

        if (!integration.IsActive)
        {
            return BadRequest(new
            {
                message = $"{integration.Name} is currently inactive."
            });
        }

        return null;
    }

    [HttpGet]
    [Authorize(Policy = "Permission:assets.view")]
    public async Task<IActionResult> GetAssets()
    {
        var assets = await _assetService.GetAssetsAsync(
            GetCurrentUserId(),
            IsSuperAdmin());

        return Ok(assets);
    }

    // GET: api/assets/1
    [HttpGet("{id}")]
    [Authorize(Policy = "Permission:assets.view")]
    public async Task<IActionResult> GetAsset(int id)
    {
        var asset = await _assetService.GetAssetAsync(
            id,
            GetCurrentUserId(),
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset bulunamadı veya erişim yetkiniz yok."
            });
        }

        return Ok(asset);
    }

    // GET: api/assets/1/scan-runs
    [HttpGet("{id}/scan-runs")]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> GetScanRuns(int id)
    {
        var asset = await _assetService.GetAssetAsync(
            id,
            GetCurrentUserId(),
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found."
            });
        }

        var scanRuns = await _scanRunService.GetByAssetIdAsync(id);

        return Ok(scanRuns);
    }

    // POST: api/assets
    [HttpPost]
    [Authorize(Policy = "Permission:assets.create")]
    public async Task<IActionResult> CreateAsset(CreateAssetRequest request)
    {
        try
        {
            var currentUserId = GetCurrentUserId();

            var assetId = await _assetService.CreateAssetAsync(
                request,
                currentUserId,
                IsSuperAdmin());

            var createdAsset = await _assetService.GetAssetAsync(
                assetId,
                currentUserId,
                IsSuperAdmin());

            var assetName = createdAsset?.Name ?? $"Asset #{assetId}";

            await _auditLogService.LogAsync(
                currentUserId,
                await GetCurrentUserNameAsync(),
                "Asset Created",
                "Asset",
                assetId,
                assetName,
                $"Asset '{assetName}' created successfully.",
                createdAsset?.OrganizationId);

            return Ok(new
            {
                message = "Asset created successfully.",
                assetId
            });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    // PUT: api/assets/1
    [HttpPut("{id}")]
    [Authorize(Policy = "Permission:assets.edit")]
    public async Task<IActionResult> UpdateAsset(
        int id,
        UpdateAssetRequest request)
    {
        try
        {
            var currentUserId = GetCurrentUserId();

            var asset = await _assetService.GetAssetAsync(
                id,
                currentUserId,
                IsSuperAdmin());

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Asset bulunamadı veya erişim yetkiniz yok."
                });
            }

            await _assetService.UpdateAssetAsync(
                id,
                request,
                currentUserId,
                IsSuperAdmin());

            await _auditLogService.LogAsync(
                currentUserId,
                await GetCurrentUserNameAsync(),
                "Asset Updated",
                "Asset",
                id,
                asset.Name,
                $"Asset '{asset.Name}' was updated.",
                asset.OrganizationId);

            return Ok(new
            {
                message = "Asset updated successfully."
            });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    // DELETE: api/assets/1
    [HttpDelete("{id}")]
    [Authorize(Policy = "Permission:assets.delete")]
    public async Task<IActionResult> DeleteAsset(int id)
    {
        try
        {
            var currentUserId = GetCurrentUserId();

            var asset = await _assetService.GetAssetAsync(
                id,
                currentUserId,
                IsSuperAdmin());

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Asset bulunamadı veya erişim yetkiniz yok."
                });
            }

            await _assetService.DeleteAssetAsync(
                id,
                currentUserId,
                IsSuperAdmin());

            await _auditLogService.LogAsync(
                currentUserId,
                await GetCurrentUserNameAsync(),
                "Asset Deleted",
                "Asset",
                id,
                asset.Name,
                $"Asset '{asset.Name}' was deleted.",
                asset.OrganizationId);

            return Ok(new
            {
                message = "Asset deleted successfully."
            });
        }
        catch (InvalidOperationException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    // PUT: api/assets/1/assign
    [HttpPut("{id}/assign")]
    [Authorize(Policy = "Permission:assets.assign")]
    public async Task<IActionResult> AssignAsset(
        int id,
        AssignAssetRequest request)
    {
        try
        {
            var currentUserId = GetCurrentUserId();

            var asset = await _assetService.GetAssetAsync(
                id,
                currentUserId,
                IsSuperAdmin());

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Asset bulunamadı."
                });
            }

            await _assetService.AssignAssetAsync(
                id,
                request.AssignedToUserId,
                currentUserId,
                IsSuperAdmin());

            var action = request.AssignedToUserId == null
                ? "Asset Unassigned"
                : "Asset Assigned";

            string description;

            if (request.AssignedToUserId.HasValue)
            {
                var assignedUser = await _userRepository.GetByIdAsync(
                    request.AssignedToUserId.Value);

                var assignedUserName = assignedUser == null
                    ? $"User #{request.AssignedToUserId.Value}"
                    : $"{assignedUser.FirstName} {assignedUser.LastName}";

                description =
                    $"Asset '{asset.Name}' was assigned to {assignedUserName}.";
            }
            else
            {
                description = $"Asset '{asset.Name}' was unassigned.";
            }

            await _auditLogService.LogAsync(
                currentUserId,
                await GetCurrentUserNameAsync(),
                action,
                "Asset",
                id,
                asset.Name,
                description,
                asset.OrganizationId);

            return Ok(new
            {
                message = request.AssignedToUserId == null
                    ? "Asset unassigned successfully."
                    : "Asset assigned successfully."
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

    // POST: api/assets/1/schedule-scan
    [HttpPost("{id:int}/schedule-scan")]
    [Authorize(Policy = "Permission:scheduledscans.manage")]
    public async Task<IActionResult> ScheduleScan(
        int id,
        [FromBody] ScheduleScanRequest request)
    {
        var asset = await _assetService.GetAssetAsync(
            id,
            GetCurrentUserId(),
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found."
            });
        }

        if (!asset.IsActive)
        {
            return BadRequest(new
            {
                message = "Cannot schedule a scan for an inactive asset."
            });
        }

        if (string.IsNullOrWhiteSpace(asset.Url))
        {
            return BadRequest(new
            {
                message = "No repository URL is configured for this asset."
            });
        }

        var scanner = request.Scanner?.Trim();

        var scannerValidation = await ValidateScannerAsync(scanner);

        if (scannerValidation != null)
            return scannerValidation;

        var turkeyTimeZone =
            TimeZoneInfo.FindSystemTimeZoneById("Turkey Standard Time");

        var scheduledLocalTime = DateTime.SpecifyKind(
            request.ScheduledAt,
            DateTimeKind.Unspecified);

        var scheduledUtc = TimeZoneInfo.ConvertTimeToUtc(
            scheduledLocalTime,
            turkeyTimeZone);

        if (scheduledUtc <= DateTime.UtcNow)
        {
            return BadRequest(new
            {
                message = "The scheduled scan time must be in the future."
            });
        }

        var userId = GetCurrentUserId();

        var scheduledScan = new ScheduledScan
        {
            AssetId = id,
            ScheduledByUserId = userId,
            Scanner = scanner,
            Status = "Scheduled",
            ScheduledAt = DateTime.SpecifyKind(
                scheduledUtc,
                DateTimeKind.Utc),
            CreatedAt = DateTime.UtcNow
        };

        _dbContext.ScheduledScans.Add(scheduledScan);
        await _dbContext.SaveChangesAsync();

        try
        {
            var jobId = BackgroundJob.Schedule<ScheduledScanJob>(
                job => job.ExecuteAsync(
                    id,
                    userId,
                    scanner,
                    scheduledScan.Id),
                new DateTimeOffset(scheduledUtc, TimeSpan.Zero));

            return Ok(new
            {
                message = "Scan scheduled successfully.",
                assetId = id,
                scheduledScanId = scheduledScan.Id,
                jobId,
                scanner,
                scheduledAtUtc = scheduledUtc,
                status = scheduledScan.Status
            });
        }
        catch (Exception ex)
        {
            scheduledScan.Status = "Failed";
            scheduledScan.Error = ex.Message;
            scheduledScan.CompletedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();

            return StatusCode(500, new
            {
                message = "Failed to schedule the scan.",
                scheduledScanId = scheduledScan.Id,
                error = ex.Message
            });
        }
    }

    // GET: api/assets/1/scheduled-scans
    [HttpGet("{id:int}/scheduled-scans")]
    [Authorize(Policy = "Permission:scheduledscans.view")]
    public async Task<IActionResult> GetScheduledScans(int id)
    {
        var asset = await _assetService.GetAssetAsync(
            id,
            GetCurrentUserId(),
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found."
            });
        }

        var scheduledScans = await _dbContext.ScheduledScans
            .Where(s => s.AssetId == id)
            .OrderByDescending(s => s.ScheduledAt)
            .Select(s => new
            {
                s.Id,
                s.AssetId,
                s.Scanner,
                s.Status,
                s.ScheduledAt,
                s.CreatedAt,
                s.StartedAt,
                s.CompletedAt,
                s.ScanRunId,
                s.Error,
                ScheduledByUser = s.ScheduledByUser == null
                    ? null
                    : $"{s.ScheduledByUser.FirstName} {s.ScheduledByUser.LastName}"
            })
            .ToListAsync();

        return Ok(scheduledScans);
    }

    // POST: api/assets/1/scan
    [HttpPost("{id}/scan")]
    [Authorize(Policy = "Permission:scans.start")]
    public async Task<IActionResult> ScanAsset(
        int id,
        [FromBody] ScanRequest request)
    {
        var asset = await _assetService.GetAssetAsync(
            id,
            GetCurrentUserId(),
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found."
            });
        }

        var scanner = request.Scanner?.Trim();

        var scannerValidation = await ValidateScannerAsync(scanner);

        if (scannerValidation != null)
            return scannerValidation;

        if (!asset.IsActive)
        {
            return BadRequest(new
            {
                message = "Cannot start a scan for an inactive asset."
            });
        }

        if (string.IsNullOrWhiteSpace(asset.Url))
        {
            return BadRequest(new
            {
                message = "No repository URL is configured for this asset."
            });
        }

        var scanRun = new ScanRun
        {
            AssetId = id,
            StartedByUserId = GetCurrentUserId(),
            Scanner = scanner,
            Source = asset.Url,
            Status = "Started",
            StartedAt = DateTime.UtcNow
        };

        await _scanRunRepository.AddAsync(scanRun);
        await _scanRunRepository.SaveChangesAsync();

        try
        {
            await _kafkaScanProducer.SendScanRequestAsync(
                id,
                asset.Url,
                scanner,
                scanRun.Id);

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                await GetCurrentUserNameAsync(),
                "Scan Started",
                "Scan",
                scanRun.Id,
                asset.Name,
                $"Scan started for Asset '{asset.Name}'. Scanner: {scanner}.",
                asset.OrganizationId);

            return Ok(new
            {
                message = "Scan started.",
                assetId = id,
                scanRunId = scanRun.Id,
                scanner,
                source = asset.Url,
                status = scanRun.Status
            });
        }
        catch (Exception ex)
        {
            scanRun.Status = "Failed";
            scanRun.CompletedAt = DateTime.UtcNow;
            scanRun.Error = ex.Message;

            await _scanRunRepository.SaveChangesAsync();

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                await GetCurrentUserNameAsync(),
                "Scan Failed",
                "Scan",
                scanRun.Id,
                asset.Name,
                $"Scan could not be started for Asset '{asset.Name}'. Scanner: {scanner}. Error: {ex.Message}",
                asset.OrganizationId);

            return StatusCode(500, new
            {
                message = "Failed to start the scan.",
                assetId = id,
                scanRunId = scanRun.Id,
                status = scanRun.Status,
                error = ex.Message
            });
        }
    }
}
