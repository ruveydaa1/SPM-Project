using Microsoft.EntityFrameworkCore;
using Application.Interfaces;
using Domain.Entities;
using Application.DTOs.Findings;
using Infrastructure.Persistence;

namespace Infrastructure.Repositories;

public class FindingRepository : IFindingRepository
{
    private readonly AppDbContext _context;

    public FindingRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task AddRangeAsync(List<Finding> findings)
    {
        await _context.Findings.AddRangeAsync(findings);
    }

    public async Task<List<Finding>> GetByAssetIdAsync(
    int assetId,
    int? startedByUserId)
    {
        var query = _context.Findings
            .Include(f => f.Asset)
            .Include(f => f.ScanRun)
            .Where(f => f.AssetId == assetId);

        if (startedByUserId.HasValue)
        {
            query = query.Where(f =>
                f.ScanRun != null &&
                f.ScanRun.StartedByUserId == startedByUserId.Value);
        }

        return await query
            .OrderByDescending(f => f.CreatedAt)
            .ToListAsync();
    }

    // Sistemdeki tum scan'lere ait tum vulnerability finding'lerini getirir.
    public async Task<List<Finding>> GetAllAsync()
    {
        return await _context.Findings
            // Finding'in bagli oldugu Asset bilgisini de getirir.
            .Include(f => f.Asset)

            // Finding'in bagli oldugu ScanRun bilgisini de getirir.
            .Include(f => f.ScanRun)

            // En yeni finding'ler once gelecek sekilde siralar.
            .OrderByDescending(f => f.CreatedAt)

            // Sorguyu calistirir ve sonuclari List<Finding> olarak dondurur.
            .ToListAsync();
    }


    public async Task<List<Finding>> GetFilteredAsync(
    FindingFilterDto filters,
    List<int>? assetIds)
    {
        var query = _context.Findings
            .Include(f => f.Asset)
            .Include(f => f.ScanRun)
            .AsQueryable();

        // Kullanıcının erişebildiği asset'lere göre sınırlandırma
        if (assetIds != null)
        {
            if (assetIds.Count == 0)
                return new List<Finding>();

            query = query.Where(f => assetIds.Contains(f.AssetId));
        }

        // İsim, açıklama ve kural kimliğine göre arama
        if (!string.IsNullOrWhiteSpace(filters.Search))
        {
            var search = filters.Search.Trim();

            query = query.Where(f =>
                f.Title.Contains(search) ||
                f.Message.Contains(search) ||
                f.CheckId.Contains(search));
        }

        // Severity filtresi
        if (!string.IsNullOrWhiteSpace(filters.Severity))
        {
            var severity = filters.Severity.Trim().ToUpper();
            query = query.Where(f => f.Severity.ToUpper() == severity);
        }

        // Scanner filtresi
        if (!string.IsNullOrWhiteSpace(filters.Scanner))
        {
            query = query.Where(f =>
                f.ScanRun != null &&
                f.ScanRun.Scanner == filters.Scanner);
        }

        // Asset filtresi
        if (filters.AssetId.HasValue)
        {
            query = query.Where(f =>
                f.AssetId == filters.AssetId.Value);
        }

        // Kullanıcı filtresi (asset'in atandığı kullanıcı)
        if (filters.UserId.HasValue)
        {
            query = query.Where(f =>
                f.Asset != null &&
                f.Asset.AssignedToUserId == filters.UserId.Value);
        }

        // Status filtresi
        if (!string.IsNullOrWhiteSpace(filters.Status))
        {
            query = query.Where(f =>
                f.Status == filters.Status);
        }

        // Category filtresi
        if (!string.IsNullOrWhiteSpace(filters.Category))
        {
            query = query.Where(f =>
                f.Category == filters.Category);
        }

        return await query
            .OrderByDescending(f => f.CreatedAt)
            .ToListAsync();
    }


    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync(
        List<int>? assetIds,
        int? startedByUserId)
    {
        var summary = new DashboardSummaryDto();

        // Kullanıcının erişebildiği asset bulunmuyorsa boş sonuç döndür.
        if (assetIds != null && assetIds.Count == 0)
            return summary;

        // Yalnızca başarıyla tamamlanmış taramaları dikkate al.
        var scanQuery = _context.ScanRuns
            .AsNoTracking()
            .Where(s => s.Status == "Completed");

        if (assetIds != null)
        {
            scanQuery = scanQuery.Where(s =>
                assetIds.Contains(s.AssetId));
        }

        // User rolü için yalnızca kendi başlattığı taramalar.
        if (startedByUserId.HasValue)
        {
            scanQuery = scanQuery.Where(s =>
                s.StartedByUserId == startedByUserId.Value);
        }

        // Her asset için en son tamamlanan taramayı bul.
        var latestScanIds = scanQuery
            .GroupBy(s => s.AssetId)
            .Select(g => g
                .OrderByDescending(s => s.CompletedAt)
                .ThenByDescending(s => s.Id)
                .Select(s => s.Id)
                .First());

        // Son başarılı taramalara ait bulgular.
        var findingsQuery = _context.Findings
            .AsNoTracking()
            .Where(f => latestScanIds.Contains(f.ScanRunId));

        // Toplam bulgu sayısı için tüm bulguları getir.
        var allFindingsQuery = _context.Findings
            .AsNoTracking();

        if (assetIds != null)
        {
            allFindingsQuery = allFindingsQuery
                .Where(f => assetIds.Contains(f.AssetId));
        }

        // User rolü için toplam sayıyı da kendi taramalarıyla sınırlandır.
        if (startedByUserId.HasValue)
        {
            allFindingsQuery = allFindingsQuery
                .Where(f => _context.ScanRuns.Any(s =>
                    s.Id == f.ScanRunId &&
                    s.StartedByUserId == startedByUserId.Value));
        }

        summary.TotalFindings = await allFindingsQuery.CountAsync();

        // Severity istatistikleri.
        summary.CriticalFindings = await findingsQuery.CountAsync(f =>
            f.Severity.ToUpper() == "CRITICAL");

        summary.HighFindings = await findingsQuery.CountAsync(f =>
            f.Severity.ToUpper() == "HIGH");

        summary.MediumFindings = await findingsQuery.CountAsync(f =>
            f.Severity.ToUpper() == "MEDIUM");

        summary.LowFindings = await findingsQuery.CountAsync(f =>
            f.Severity.ToUpper() == "LOW");

        // Status istatistikleri.
        summary.OpenFindings = await findingsQuery.CountAsync(f =>
            f.Status.ToUpper() == "OPEN");

        summary.InProgressFindings = await findingsQuery.CountAsync(f =>
            f.Status.ToUpper() == "IN PROGRESS");

        summary.ResolvedFindings = await findingsQuery.CountAsync(f =>
            f.Status.ToUpper() == "RESOLVED");

        summary.FalsePositiveFindings = await findingsQuery.CountAsync(f =>
            f.Status.ToUpper() == "FALSEPOSITIVE");

        summary.WontFixFindings = await findingsQuery.CountAsync(f =>
            f.Status.ToUpper() == "WONT FIX");

        // CVSS puanı bulunan en yüksek 10 Critical bulgu.
        summary.TopCriticalFindings = await findingsQuery
            .Where(f =>
                f.Severity.ToUpper() == "CRITICAL" &&
                f.CvssScore.HasValue)
            .OrderByDescending(f => f.CvssScore)
            .ThenByDescending(f => f.CreatedAt)
            .Take(10)
            .Select(f => new DashboardTopCriticalFindingDto
            {
                Id = f.Id,
                Title = f.Title,
                Severity = f.Severity,
                CvssScore = f.CvssScore!.Value,
                Status = f.Status,
                AssetName = f.Asset != null
                    ? f.Asset.Name
                    : "Unknown",
                Scanner = f.ScanRun != null
                    ? f.ScanRun.Scanner
                    : "Unknown",
                CreatedAt = f.CreatedAt
            })
            .ToListAsync();

        // Scanner bazında bulgu dağılımı.
        summary.ScannerDistribution = await findingsQuery
            .Include(f => f.ScanRun)
            .Where(f => f.ScanRun != null)
            .GroupBy(f => f.ScanRun!.Scanner)
            .Select(g => new DashboardScannerDistributionDto
            {
                Scanner = g.Key,
                Count = g.Count()
            })
            .ToListAsync();

        return summary;
    }

    public async Task<Finding?> GetByIdAsync(int id)
    {
        return await _context.Findings
            .Include(f => f.Asset)
            .Include(f => f.ScanRun)
            .FirstOrDefaultAsync(f => f.Id == id);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}