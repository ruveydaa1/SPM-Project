using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;

namespace Infrastructure.Services;

public class ScheduledScanJob
{
    private readonly IAssetRepository _assetRepository;
    private readonly IScanRunRepository _scanRunRepository;
    private readonly KafkaScanProducer _kafkaScanProducer;
    private readonly AppDbContext _dbContext;
    private readonly ILogger<ScheduledScanJob> _logger;
    private readonly IAuditLogService _auditLogService;
    private readonly IUserRepository _userRepository;

    public ScheduledScanJob(
        IAssetRepository assetRepository,
        IScanRunRepository scanRunRepository,
        KafkaScanProducer kafkaScanProducer,
        AppDbContext dbContext,
        ILogger<ScheduledScanJob> logger,
        IAuditLogService auditLogService,
        IUserRepository userRepository)
    {
        _assetRepository = assetRepository;
        _scanRunRepository = scanRunRepository;
        _kafkaScanProducer = kafkaScanProducer;
        _dbContext = dbContext;
        _logger = logger;
        _auditLogService = auditLogService;
        _userRepository = userRepository;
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

    public async Task ExecuteAsync(
        int assetId,
        int? startedByUserId,
        string scanner,
        int scheduledScanId)
    {
        var scheduledScan = await _dbContext.ScheduledScans
            .FirstOrDefaultAsync(s => s.Id == scheduledScanId);

        if (scheduledScan == null)
        {
            _logger.LogWarning(
                "Scheduled scan record not found: {ScheduledScanId}",
                scheduledScanId);

            return;
        }

        if (scheduledScan.AssetId != assetId)
        {
            _logger.LogWarning(
                "Scheduled scan {ScheduledScanId} does not belong to asset {AssetId}.",
                scheduledScanId,
                assetId);

            scheduledScan.Status = "Failed";
            scheduledScan.Error = "Scheduled scan asset mismatch.";
            scheduledScan.CompletedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();
            return;
        }

        var asset = await _assetRepository.GetByIdAsync(assetId);

        if (asset == null)
        {
            scheduledScan.Status = "Failed";
            scheduledScan.Error = "Asset not found.";
            scheduledScan.CompletedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync();
            return;
        }

        if (asset.Organization == null || !asset.Organization.IsActive)
        {
            scheduledScan.Status = "Failed";
            scheduledScan.Error = "Organization is inactive or unavailable.";
            scheduledScan.CompletedAt = DateTime.UtcNow;

            await _dbContext.SaveChangesAsync();

            _logger.LogWarning(
                "Scheduled scan cancelled because organization is inactive. AssetId: {AssetId}, OrganizationId: {OrganizationId}",
                asset.Id,
                asset.OrganizationId);

            return;
        }

        if (!asset.IsActive || string.IsNullOrWhiteSpace(asset.Url))
        {
            scheduledScan.Status = "Failed";
            scheduledScan.Error = "Asset is inactive or repository URL is empty.";
            scheduledScan.CompletedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync();
            return;
        }

        if (string.IsNullOrWhiteSpace(scanner) ||
            (!scanner.Equals("Semgrep", StringComparison.OrdinalIgnoreCase) &&
            !scanner.Equals("Trivy", StringComparison.OrdinalIgnoreCase) &&
            !scanner.Equals("Gitleaks", StringComparison.OrdinalIgnoreCase) &&
            !scanner.Equals("SonarQube", StringComparison.OrdinalIgnoreCase)))
        {
            scheduledScan.Status = "Failed";
            scheduledScan.Error = "Unsupported scanner. Please select a valid scanner.";
            scheduledScan.CompletedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync();

            throw new InvalidOperationException(
                "Unsupported scanner. Please select a valid scanner.");
        }

        scheduledScan.Status = "Running";
        scheduledScan.StartedAt = DateTime.UtcNow;
        await _dbContext.SaveChangesAsync();

        var scanRun = new ScanRun
        {
            AssetId = asset.Id,
            StartedByUserId = startedByUserId,
            Scanner = scanner,
            Source = asset.Url,
            Status = "Started",
            StartedAt = DateTime.UtcNow
        };

        await _scanRunRepository.AddAsync(scanRun);
        await _scanRunRepository.SaveChangesAsync();

        scheduledScan.ScanRunId = scanRun.Id;
        await _dbContext.SaveChangesAsync();

        try
        {
            await _kafkaScanProducer.SendScanRequestAsync(
                asset.Id,
                asset.Url,
                scanner,
                scanRun.Id);

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                await GetUserNameAsync(scanRun.StartedByUserId),
                "Scan Started",
                "Scan",
                scanRun.Id,
                asset.Name,
                $"Scheduled scan started for Asset '{asset.Name}'. Scanner: {scanner}.",
                asset.OrganizationId);

            if (_logger.IsEnabled(LogLevel.Information))
            {
                _logger.LogInformation(
                    "Scheduled scan request sent to Kafka. AssetId: {AssetId}, ScanRunId: {ScanRunId}",
                    asset.Id,
                    scanRun.Id);
            }
        }
        catch (Exception ex)
        {
            scanRun.Status = "Failed";
            scanRun.CompletedAt = DateTime.UtcNow;
            scanRun.Error = ex.Message;
            await _scanRunRepository.SaveChangesAsync();

            scheduledScan.Status = "Failed";
            scheduledScan.Error = ex.Message;
            scheduledScan.CompletedAt = DateTime.UtcNow;
            await _dbContext.SaveChangesAsync();

            await _auditLogService.LogAsync(
                scanRun.StartedByUserId,
                await GetUserNameAsync(scanRun.StartedByUserId),
                "Scan Failed",
                "Scan",
                scanRun.Id,
                asset.Name,
                $"Scheduled scan could not be started for Asset '{asset.Name}'. Scanner: {scanner}. Error: {ex.Message}",
                asset.OrganizationId);

            _logger.LogError(
                ex,
                "Failed to send scheduled scan request to Kafka. AssetId: {AssetId}, ScanRunId: {ScanRunId}",
                asset.Id,
                scanRun.Id);

            throw;
        }
    }
}