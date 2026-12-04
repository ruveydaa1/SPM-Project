using Microsoft.EntityFrameworkCore;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;

namespace Infrastructure.Repositories;

public class SbomRepository : ISbomRepository
{
    private readonly AppDbContext _context;

    public SbomRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<Sbom?> GetByScanRunIdAsync(int scanRunId)
    {
        return await _context.Sboms
            .FirstOrDefaultAsync(s => s.ScanRunId == scanRunId);
    }

    public async Task<List<Sbom>> GetByAssetIdAsync(int assetId)
    {
        return await _context.Sboms
            .Where(s => s.AssetId == assetId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();
    }

    public async Task<Sbom?> GetByIdAsync(int id)
    {
        return await _context.Sboms
            .FirstOrDefaultAsync(s => s.Id == id);
    }

    public async Task AddAsync(Sbom sbom)
    {
        await _context.Sboms.AddAsync(sbom);
    }

    public async Task UpdateAsync(Sbom sbom)
    {
        _context.Sboms.Update(sbom);
        await Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}