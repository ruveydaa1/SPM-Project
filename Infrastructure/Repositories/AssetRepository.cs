using Microsoft.EntityFrameworkCore;
using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;

namespace Infrastructure.Repositories;

public class AssetRepository : IAssetRepository
{
    private readonly AppDbContext _context;

    public AssetRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Asset>> GetAllAsync(
    int? organizationId,
    int? userId,
    bool includeAll)
    {
        var query = _context.Assets
            .Include(a => a.Organization)
            .AsQueryable();

        if (organizationId.HasValue)
        {
            query = query.Where(a =>
                a.OrganizationId == organizationId.Value);
        }

        if (!includeAll && userId.HasValue)
        {
            query = query.Where(a =>
                a.CreatedByUserId == userId ||
                a.AssignedToUserId == userId);
        }

        return await query.ToListAsync();
    }

    public async Task<Asset?> GetByIdAsync(int id)
    {
        return await _context.Assets
            .Include(a => a.Organization)
            .FirstOrDefaultAsync(a => a.Id == id);
    }

    public async Task AddAsync(Asset asset)
    {
        await _context.Assets.AddAsync(asset);
    }

    public async Task UpdateAsync(Asset asset)
    {
        _context.Assets.Update(asset);
        await Task.CompletedTask;
    }

    public async Task DeleteAsync(Asset asset)
    {
        _context.Assets.Remove(asset);
        await Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}