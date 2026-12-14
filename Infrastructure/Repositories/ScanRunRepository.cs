
using Microsoft.EntityFrameworkCore;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;

namespace Infrastructure.Repositories;

public class ScanRunRepository : IScanRunRepository
{
    private readonly AppDbContext _context;

    public ScanRunRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<ScanRun?> GetByIdAsync(int id)
    {
        return await _context.ScanRuns
            .Include(s => s.Findings)
            .Include(s => s.StartedByUser)
                .ThenInclude(u => u!.UserRoles)
                    .ThenInclude(ur => ur.Role)
            .FirstOrDefaultAsync(s => s.Id == id);
    }

    public async Task<List<ScanRun>> GetByAssetIdAsync(int assetId)
    {
        return await _context.ScanRuns
            .Include(s => s.Findings)
            .Include(s => s.StartedByUser)
                .ThenInclude(u => u!.UserRoles)
                    .ThenInclude(ur => ur.Role)
            .Where(s => s.AssetId == assetId)
            .OrderByDescending(s => s.StartedAt)
            .ToListAsync();
    }

    public async Task<List<ScanRun>> GetAllAsync()
    {
        return await _context.ScanRuns
            .Include(s => s.Findings)
            .Include(s => s.StartedByUser)
                .ThenInclude(u => u!.UserRoles)
                    .ThenInclude(ur => ur.Role)
            .OrderByDescending(s => s.StartedAt)
            .ToListAsync();
    }

    public async Task<List<ScanRun>> GetByAssetIdsAsync(
    List<int> assetIds)
    {
        if (assetIds.Count == 0)
            return new List<ScanRun>();

        return await _context.ScanRuns
            .Include(s => s.Findings)
            .Include(s => s.StartedByUser)
                .ThenInclude(u => u!.UserRoles)
                    .ThenInclude(ur => ur.Role)
            .Where(s => assetIds.Contains(s.AssetId))
            .OrderByDescending(s => s.StartedAt)
            .ToListAsync();
    }

    public async Task AddAsync(ScanRun scanRun)
    {
        await _context.ScanRuns.AddAsync(scanRun);
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
