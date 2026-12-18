using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Application.DTOs.Scan;
using Application.Interfaces;
using Infrastructure.Persistence;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/scan-runs")]
[Authorize]
public class ScanRunController : ControllerBase
{
    private readonly IScanRunRepository _scanRunRepository;
    private readonly IFindingRepository _findingRepository;
    private readonly IFindingFingerprintService _findingFingerprintService;
    private readonly ISarifExportService _sarifExportService;
    private readonly IAssetService _assetService;
    private readonly IAuditLogService _auditLogService;
    private readonly ILogger<ScanRunController> _logger;
    private readonly AppDbContext _dbContext;
    private readonly IUserRepository _userRepository;


    public ScanRunController(
    IScanRunRepository scanRunRepository,
    IFindingRepository findingRepository,
    IFindingFingerprintService findingFingerprintService,
    IAssetService assetService,
    IUserRepository userRepository,
    ILogger<ScanRunController> logger,
    ISarifExportService sarifExportService,
    AppDbContext dbContext,
    IAuditLogService auditLogService)
    {
        _scanRunRepository = scanRunRepository;
        _findingRepository = findingRepository;
        _findingFingerprintService = findingFingerprintService;
        _assetService = assetService;
        _userRepository = userRepository;
        _logger = logger;
        _sarifExportService = sarifExportService;
        _dbContext = dbContext;
        _auditLogService = auditLogService;
    }
    //butun tarama kayitlarini ve bulgularini getirir
    // GET: api/scan-runs
    [HttpGet]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> GetAll()
    {
        var includeAll =
            User.IsInRole("SuperAdmin") ||
            User.IsInRole("Admin");

        List<Domain.Entities.ScanRun> scanRuns;

        if (includeAll)
        {
            // Admin ve SuperAdmin bütün taramaları görebilir.
            scanRuns = await _scanRunRepository.GetAllAsync();
        }
        else
        {
            var userIdValue = User.FindFirst(
                System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

            if (!int.TryParse(userIdValue, out var userId))
                return Unauthorized();

            // Kullanıcının erişebildiği asset'leri getir.
            var assets = await _assetService.GetAssetsAsync(
                userId,
                false);

            var assetIds = assets
                .Select(a => a.Id)
                .ToList();

            // Yalnızca erişilebilir asset'lerin taramalarını getir.
            scanRuns = await _scanRunRepository.GetByAssetIdsAsync(
                assetIds);

            // User yalnızca kendi başlattığı taramaları görebilir.
            // Developer ise erişebildiği asset'lerin bütün taramalarını görebilir.
            if (User.IsInRole("User"))
            {
                scanRuns = scanRuns
                    .Where(s => s.StartedByUserId == userId)
                    .ToList();
            }
        }

        var result = scanRuns
            .Select(scanRun => new ScanRunDto
            {
                Id = scanRun.Id,
                AssetId = scanRun.AssetId,
                StartedByUserId = scanRun.StartedByUserId,
                StartedByUserName = scanRun.StartedByUser == null
                    ? null
                    : $"{scanRun.StartedByUser.FirstName} {scanRun.StartedByUser.LastName}",
                StartedByUserRole = scanRun.StartedByUser?.UserRoles
                    .Select(ur => ur.Role.Name)
                    .FirstOrDefault(),
                Scanner = scanRun.Scanner,
                Source = scanRun.Source,
                Status = scanRun.Status,
                StartedAt = scanRun.StartedAt,
                CompletedAt = scanRun.CompletedAt,
                Error = scanRun.Error,

                Findings = scanRun.Findings
                    .Select(f => new ScanFindingDto
                    {
                        CheckId = f.CheckId,
                        Identifier = f.Identifier,
                        IdentifierType = f.IdentifierType,
                        Title = f.Title,
                        Path = f.Path,
                        StartLine = f.StartLine,
                        StartColumn = f.StartColumn,
                        EndLine = f.EndLine,
                        EndColumn = f.EndColumn,
                        Message = f.Message,
                        Category = f.Category,
                        Severity = f.Severity,
                        PackageName = f.PackageName,
                        InstalledVersion = f.InstalledVersion,
                        FixedVersion = f.FixedVersion,
                        Status = f.Status,
                        Confidence = f.Confidence,
                        Impact = f.Impact,
                        Cwe = f.Cwe,
                        Owasp = f.Owasp,
                        VulnerabilityClass = f.VulnerabilityClass,
                        Reference = f.Reference
                    })
                    .ToList()
            })
            .ToList();

        return Ok(result);
    }

    //belirli bir taramanin detaylarini getirir
    // GET: api/scan-runs/1
    [HttpGet("{id:int}")]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> GetById(int id)
    {
        var scanRun =
            await _scanRunRepository.GetByIdAsync(id);

        if (scanRun == null)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
        }
        if (User.IsInRole("User") || User.IsInRole("Developer"))
        {
            var userIdValue = User.FindFirst(
                System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

            if (!int.TryParse(userIdValue, out var userId))
                return Unauthorized();

            // Asset'e erişimi kontrol et.
            var asset = await _assetService.GetAssetAsync(
                scanRun.AssetId,
                userId,
                false);

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Scan run not found."
                });
            }

            // User yalnızca kendi başlattığı taramayı görebilir.
            if (User.IsInRole("User") &&
                scanRun.StartedByUserId != userId)
            {
                return NotFound(new
                {
                    message = "Scan run not found."
                });
            }
        }

        var result = new ScanRunDto
        {
            Id = scanRun.Id,
            AssetId = scanRun.AssetId,
            StartedByUserId = scanRun.StartedByUserId,
            StartedByUserName = scanRun.StartedByUser == null
                ? null
                : $"{scanRun.StartedByUser.FirstName} {scanRun.StartedByUser.LastName}",
            StartedByUserRole = scanRun.StartedByUser?.UserRoles
                .Select(ur => ur.Role.Name)
                .FirstOrDefault(),
            Scanner = scanRun.Scanner,
            Source = scanRun.Source,
            Status = scanRun.Status,
            StartedAt = scanRun.StartedAt,
            CompletedAt = scanRun.CompletedAt,
            Error = scanRun.Error,

            Findings = scanRun.Findings
                .Select(f => new ScanFindingDto
                {
                    CheckId = f.CheckId,
                    Path = f.Path,
                    StartLine = f.StartLine,
                    StartColumn = f.StartColumn,
                    EndLine = f.EndLine,
                    EndColumn = f.EndColumn,
                    Message = f.Message,
                    Category = f.Category,
                    Severity = f.Severity,
                    Confidence = f.Confidence,
                    Impact = f.Impact,
                    Cwe = f.Cwe,
                    Owasp = f.Owasp,
                    VulnerabilityClass = f.VulnerabilityClass,
                    Reference = f.Reference
                })
                .ToList()
        };

        return Ok(result);
    }

    // GET: api/scan-runs/1/sarif
    // Tamamlanmış taramanın bulgularını SARIF formatında indirir.
    [HttpGet("{id:int}/sarif")]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> DownloadSarif(int id)
    {
        try
        {
            var scanRun = await _scanRunRepository.GetByIdAsync(id);

            if (scanRun == null)
            {
                return NotFound(new { message = "Scan run not found." });
            }

            if (User.IsInRole("User") || User.IsInRole("Developer"))
            {
                var userIdValue = User.FindFirst(
                    System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

                if (!int.TryParse(userIdValue, out var userId))
                    return Unauthorized();

                var asset = await _assetService.GetAssetAsync(
                    scanRun.AssetId,
                    userId,
                    false);

                if (asset == null)
                {
                    return NotFound(new
                    {
                        message = "Scan run not found."
                    });
                }

                if (User.IsInRole("User") &&
                    scanRun.StartedByUserId != userId)
                {
                    return NotFound(new
                    {
                        message = "Scan run not found."
                    });
                }
            }

            var sarifJson =
                await _sarifExportService.GenerateSarifAsync(id);

            if (sarifJson == null)
            {
                return NotFound(new
                {
                    message = "Scan run not found."
                });
            }

            var fileBytes = System.Text.Encoding.UTF8.GetBytes(sarifJson);

            return File(
                fileBytes,
                "application/sarif+json",
                $"scan-{id}.sarif");
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new
            {
                message = ex.Message
            });
        }
        catch (Exception ex)
        {
            _logger.LogError(
                ex,
                "SARIF export failed. ScanRunId: {ScanRunId}",
                id);

            return StatusCode(500, new
            {
                message = "An error occurred while generating the SARIF report."
            });
        }
    }

    private async Task<string> GetUserNameAsync(int? userId)
    {
        if (userId == null)
            return "System";

        var user = await _userRepository.GetByIdAsync(userId.Value);

        return user == null
            ? "System"
            : $"{user.FirstName} {user.LastName}";
    }

    //gelen sonucu isler tarama durumunu gunceller ve bulgulari kaydeder
    // POST: api/scan-runs/result
    [HttpPost("result")]
    [AllowAnonymous]
    public async Task<IActionResult> ReceiveScanResult(
    [FromBody] ScanResult scanResult)
    {
        if (scanResult == null)
        {
            return BadRequest(new
            {
                message = "Scan result cannot be empty."
            });
        }

        if (_logger.IsEnabled(LogLevel.Information))
        {
            _logger.LogInformation(
                "Scan result received. AssetId: {AssetId}, ScanRunId: {ScanRunId}, Success: {Success}",
                scanResult.AssetId,
                scanResult.ScanRunId,
                scanResult.Success);
        }

        var scanRun =
            await _scanRunRepository.GetByIdAsync(
                scanResult.ScanRunId);

        if (scanRun == null)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
        }

        var asset = await _assetService.GetAssetAsync(
    scanRun.AssetId,
    scanRun.StartedByUserId,
    true);

        var assetName = asset?.Name ?? $"Asset #{scanRun.AssetId}";

        var userName = await GetUserNameAsync(scanRun.StartedByUserId);

        var scheduledScan = await _dbContext.ScheduledScans
            .FirstOrDefaultAsync(s => s.ScanRunId == scanRun.Id);

        if (scanResult.Success)
        {
            scanRun.Status = "Completed";
            scanRun.CompletedAt = DateTime.UtcNow;
            scanRun.Error = string.Empty;

            await _scanRunRepository.SaveChangesAsync();


            if (scanResult.Findings.Count > 0)
            {
                var now = DateTime.UtcNow;

                // Bu asset'e ait mevcut takip kayıtlarını getir.
                var existingTrackings = await _dbContext.FindingTrackings
                    .Where(ft => ft.AssetId == scanResult.AssetId)
                    .ToListAsync();

                var trackingMap = existingTrackings
                    .ToDictionary(ft => ft.Fingerprint);

                // Tarama başlamadan önce var olan fingerprint'leri sakla.
                var previouslySeenFingerprints = existingTrackings
                    .Select(ft => ft.Fingerprint)
                    .ToHashSet();

                var findings = new List<Domain.Entities.Finding>();

                foreach (var f in scanResult.Findings)
                {
                    var fingerprint = _findingFingerprintService.Generate(
                        scanRun.Scanner,
                        f);

                    if (!trackingMap.TryGetValue(fingerprint, out var tracking))
                    {
                        tracking = new Domain.Entities.FindingTracking
                        {
                            AssetId = scanResult.AssetId,
                            Fingerprint = fingerprint,
                            ApprovalStatus = "Pending",
                            FirstSeenAt = now,
                            LastSeenAt = now
                        };

                        _dbContext.FindingTrackings.Add(tracking);
                        trackingMap[fingerprint] = tracking;
                    }
                    else
                    {
                        tracking.LastSeenAt = now;
                    }

                    var occurrenceType =
                        previouslySeenFingerprints.Contains(fingerprint)
                            ? "Recurrent"
                            : "New";

                    var finding = new Domain.Entities.Finding
                    {
                        AssetId = scanResult.AssetId,
                        ScanRunId = scanResult.ScanRunId,
                        FindingTracking = tracking,

                        CheckId = f.CheckId,
                        Identifier = f.Identifier,
                        IdentifierType = f.IdentifierType,

                        Title = string.IsNullOrWhiteSpace(f.Title)
                            ? f.Message
                            : f.Title,

                        Path = f.Path,
                        StartLine = f.StartLine,
                        StartColumn = f.StartColumn,
                        EndLine = f.EndLine,
                        EndColumn = f.EndColumn,

                        Message = f.Message,
                        Category = f.Category,
                        Severity = f.Severity,

                        PackageName = f.PackageName,
                        InstalledVersion = f.InstalledVersion,
                        FixedVersion = f.FixedVersion,

                        Status = string.IsNullOrWhiteSpace(f.Status)
                            ? "Open"
                            : f.Status,

                        OccurrenceType = occurrenceType,

                        Confidence = f.Confidence,
                        Impact = f.Impact,
                        Cwe = f.Cwe,
                        Owasp = f.Owasp,
                        VulnerabilityClass = f.VulnerabilityClass,
                        Reference = f.Reference,

                        CreatedAt = now
                    };

                    findings.Add(finding);
                }

                await _findingRepository.AddRangeAsync(findings);
                await _findingRepository.SaveChangesAsync();

                if (_logger.IsEnabled(LogLevel.Information))
                {
                    _logger.LogInformation(
                        "{Count} findings saved. AssetId: {AssetId}, ScanRunId: {ScanRunId}",
                        findings.Count,
                        scanResult.AssetId,
                        scanResult.ScanRunId);
                }
            }

            if (scheduledScan != null)
            {
                scheduledScan.Status = "Completed";
                scheduledScan.CompletedAt = DateTime.UtcNow;
                scheduledScan.Error = string.Empty;

                await _dbContext.SaveChangesAsync();
            }

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                userName,
                "Scan Completed",
                "Scan",
                scanRun.Id,
                assetName,
                $"Scan completed successfully for Asset '{assetName}'. Scanner: {scanRun.Scanner}.");
        }
        else
        {
            scanRun.Status = "Failed";
            scanRun.CompletedAt = DateTime.UtcNow;
            scanRun.Error = scanResult.Error;

            await _scanRunRepository.SaveChangesAsync();

            _logger.LogWarning(
                "Asset scan failed. AssetId: {AssetId}, ScanRunId: {ScanRunId}, Error: {Error}",
                scanResult.AssetId,
                scanResult.ScanRunId,
                scanResult.Error);

            if (scheduledScan != null)
            {
                scheduledScan.Status = "Failed";
                scheduledScan.CompletedAt = DateTime.UtcNow;
                scheduledScan.Error = scanResult.Error ?? string.Empty;

                await _dbContext.SaveChangesAsync();
            }

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                userName,
                "Scan Failed",
                "Scan",
                scanRun.Id,
                assetName,
                $"Scan failed for Asset '{assetName}'. Scanner: {scanRun.Scanner}. Error: {scanResult.Error}");
        }

        return Ok(new
        {
            message = "Scan result processed successfully."
        });
    }
}