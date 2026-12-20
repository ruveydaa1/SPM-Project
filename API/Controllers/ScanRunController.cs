using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Application.DTOs.Scan;
using Application.Interfaces;
using Infrastructure.Persistence;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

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
    private readonly IConfiguration _configuration;

    public ScanRunController(
        IScanRunRepository scanRunRepository,
        IFindingRepository findingRepository,
        IFindingFingerprintService findingFingerprintService,
        IAssetService assetService,
        IUserRepository userRepository,
        ILogger<ScanRunController> logger,
        ISarifExportService sarifExportService,
        AppDbContext dbContext,
        IAuditLogService auditLogService,
        IConfiguration configuration)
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
        _configuration = configuration;
    }

    private int GetCurrentUserId()
    {
        var userIdValue = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userIdValue, out var userId))
            throw new UnauthorizedAccessException("Kullanıcı bilgisi bulunamadı.");

        return userId;
    }

    private bool IsSuperAdmin() => User.IsInRole("SuperAdmin");

    // GET: api/scan-runs
    [HttpGet]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> GetAll()
    {
        var currentUserId = GetCurrentUserId();

        // Kullanıcının erişebildiği asset'leri getir.
        // SuperAdmin tüm organizasyonları, Admin kendi organizasyonunu,
        // Developer/User ise kendi erişebildiği asset'leri görür.
        var assets = await _assetService.GetAssetsAsync(
            currentUserId,
            IsSuperAdmin());

        var assetIds = assets
            .Select(a => a.Id)
            .ToList();

        var scanRuns = await _scanRunRepository.GetByAssetIdsAsync(assetIds);

        // User yalnızca kendi başlattığı taramaları görebilir.
        if (User.IsInRole("User"))
        {
            scanRuns = scanRuns
                .Where(s => s.StartedByUserId == currentUserId)
                .ToList();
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
                        CvssScore = f.CvssScore,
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

    // GET: api/scan-runs/1
    [HttpGet("{id:int}")]
    [Authorize(Policy = "Permission:scans.view")]
    public async Task<IActionResult> GetById(int id)
    {
        var scanRun = await _scanRunRepository.GetByIdAsync(id);

        if (scanRun == null)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
        }

        var currentUserId = GetCurrentUserId();

        // Bütün roller için asset erişimini kontrol et.
        var asset = await _assetService.GetAssetAsync(
            scanRun.AssetId,
            currentUserId,
            IsSuperAdmin());

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
        }

        // User yalnızca kendi başlattığı taramayı görebilir.
        if (User.IsInRole("User") &&
            scanRun.StartedByUserId != currentUserId)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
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
                    CvssScore = f.CvssScore,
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

            var currentUserId = GetCurrentUserId();

            // SARIF indirme işleminde de asset erişimini kontrol et.
            var asset = await _assetService.GetAssetAsync(
                scanRun.AssetId,
                currentUserId,
                IsSuperAdmin());

            if (asset == null)
            {
                return NotFound(new
                {
                    message = "Scan run not found."
                });
            }

            if (User.IsInRole("User") &&
                scanRun.StartedByUserId != currentUserId)
            {
                return NotFound(new
                {
                    message = "Scan run not found."
                });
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

    private bool IsValidInternalApiKey()
    {
        var configuredApiKey =
            _configuration["InternalServices:ApiKey"];

        var providedApiKey =
            Request.Headers["X-Internal-Api-Key"].ToString();

        if (string.IsNullOrWhiteSpace(configuredApiKey) ||
            string.IsNullOrWhiteSpace(providedApiKey))
        {
            return false;
        }

        return CryptographicOperations.FixedTimeEquals(
            Encoding.UTF8.GetBytes(configuredApiKey),
            Encoding.UTF8.GetBytes(providedApiKey));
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

    // POST: api/scan-runs/result
    [HttpPost("result")]
    [AllowAnonymous]
    public async Task<IActionResult> ReceiveScanResult(
        [FromBody] ScanResult scanResult)
    {
        if (!IsValidInternalApiKey())
        {
            return Unauthorized(new
            {
                message = "Invalid internal API key."
            });
        }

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

        var scanRun = await _scanRunRepository.GetByIdAsync(
            scanResult.ScanRunId);

        if (scanRun == null)
        {
            return NotFound(new
            {
                message = "Scan run not found."
            });
        }

        if (scanRun.AssetId != scanResult.AssetId)
        {
            _logger.LogWarning(
                "Scan result AssetId mismatch. ScanRunId: {ScanRunId}, ExpectedAssetId: {ExpectedAssetId}, ReceivedAssetId: {ReceivedAssetId}",
                scanRun.Id,
                scanRun.AssetId,
                scanResult.AssetId);

            return BadRequest(new
            {
                message = "Scan result asset does not match the scan run."
            });
        }

        if (!string.Equals(
        scanRun.Scanner,
        scanResult.Scanner,
        StringComparison.OrdinalIgnoreCase))
        {
            _logger.LogWarning(
                "Scan result scanner mismatch. ScanRunId: {ScanRunId}, ExpectedScanner: {ExpectedScanner}, ReceivedScanner: {ReceivedScanner}",
                scanRun.Id,
                scanRun.Scanner,
                scanResult.Scanner);

            return BadRequest(new
            {
                message = "Scan result scanner does not match the scan run."
            });
        }

        // Daha önce tamamlanmış veya başarısız olmuş tarama
        // sonuçlarının tekrar işlenmesini engelle.
        if (scanRun.Status == "Completed" ||
            scanRun.Status == "Failed")
        {
            _logger.LogInformation(
                "Duplicate scan result ignored. ScanRunId: {ScanRunId}, Status: {Status}",
                scanRun.Id,
                scanRun.Status);

            return Ok(new
            {
                message = "Scan result has already been processed."
            });
        }

        // Yalnızca devam eden taramaların sonuçları kabul edilir.
        if (scanRun.Status != "Running")
        {
            return Conflict(new
            {
                message = "Scan run is not in a state that accepts results."
            });
        }

        // Bu endpoint scanner servisinden anonim olarak çağrıldığı için
        // kullanıcı ID'si üzerinden AssetService erişim kontrolü yapmıyoruz.
        // Asset adını doğrudan veritabanından alıyoruz.
        var assetInfo = await _dbContext.Assets
    .AsNoTracking()
    .Where(a => a.Id == scanRun.AssetId)
    .Select(a => new
    {
        a.Name,
        a.OrganizationId,
        IsOrganizationActive = a.Organization != null &&
                               a.Organization.IsActive
    })
    .FirstOrDefaultAsync();

        if (assetInfo == null)
        {
            return NotFound(new
            {
                message = "Scan run asset not found."
            });
        }

        if (!assetInfo.IsOrganizationActive && scanResult.Success)
        {
            _logger.LogWarning(
                "Successful scan result rejected because organization is inactive. AssetId: {AssetId}, OrganizationId: {OrganizationId}",
                scanRun.AssetId,
                assetInfo.OrganizationId);

            return StatusCode(StatusCodes.Status403Forbidden, new
            {
                message = "Successful scan results cannot be saved because the asset's organization is inactive."
            });
        }

        var assetName = assetInfo.Name;
        var organizationId = assetInfo.OrganizationId;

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

                var existingTrackings = await _dbContext.FindingTrackings
                    .Where(ft => ft.AssetId == scanResult.AssetId)
                    .ToListAsync();

                var trackingMap = existingTrackings
                    .ToDictionary(ft => ft.Fingerprint);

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
                        CvssScore = f.CvssScore,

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
                $"Scan completed successfully for Asset '{assetName}'. Scanner: {scanRun.Scanner}.",
                organizationId);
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
                $"Scan failed for Asset '{assetName}'. Scanner: {scanRun.Scanner}. Error: {scanResult.Error}",
                organizationId);
        }

        return Ok(new
        {
            message = "Scan result processed successfully."
        });
    }
}
