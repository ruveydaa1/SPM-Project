using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class OrganizationRepository : IOrganizationRepository
{
    private readonly AppDbContext _context;

    public OrganizationRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Organization>> GetAllAsync()
    {
        return await _context.Organizations
            .Include(o => o.IntegrationInstances)
                .ThenInclude(a => a.IntegrationInstance)
                    .ThenInclude(i => i.Integration)
            .OrderBy(o => o.Name)
            .ToListAsync();
    }

    public async Task<Organization?> GetByIdAsync(int id)
    {
        return await _context.Organizations
            .FirstOrDefaultAsync(o => o.Id == id);
    }

    public async Task<bool> NameExistsAsync(string name, int? excludeId = null)
    {
        var normalizedName = name.Trim().ToLower();

        var query = _context.Organizations
            .Where(o => o.Name.ToLower() == normalizedName);

        if (excludeId.HasValue)
        {
            query = query.Where(o => o.Id != excludeId.Value);
        }

        return await query.AnyAsync();
    }

    public async Task<Organization?> GetByIdWithIntegrationInstancesAsync(int id)
    {
        return await _context.Organizations
            .Include(o => o.IntegrationInstances)
                .ThenInclude(a => a.IntegrationInstance)
                    .ThenInclude(i => i.Integration)
            .FirstOrDefaultAsync(o => o.Id == id);
    }

    public async Task AddAsync(Organization organization)
    {
        await _context.Organizations.AddAsync(organization);
    }

    public Task UpdateAsync(Organization organization)
    {
        _context.Organizations.Update(organization);
        return Task.CompletedTask;
    }

    public async Task<int> GetUserCountAsync(int organizationId)
    {
        return await _context.Users
            .CountAsync(u => u.OrganizationId == organizationId);
    }

    public async Task<int> GetAssetCountAsync(int organizationId)
    {
        return await _context.Assets
            .CountAsync(a => a.OrganizationId == organizationId);
    }

    public async Task<Dictionary<int, int>> GetUserCountsAsync()
    {
        return await _context.Users
            .Where(u => u.OrganizationId.HasValue)
            .GroupBy(u => u.OrganizationId!.Value)
            .Select(g => new
            {
                OrganizationId = g.Key,
                Count = g.Count()
            })
            .ToDictionaryAsync(
                x => x.OrganizationId,
                x => x.Count
            );
    }

    public async Task<Dictionary<int, int>> GetAssetCountsAsync()
    {
        return await _context.Assets
            .GroupBy(a => a.OrganizationId)
            .Select(g => new
            {
                OrganizationId = g.Key,
                Count = g.Count()
            })
            .ToDictionaryAsync(
                x => x.OrganizationId,
                x => x.Count
            );
    }

    public Task RemoveIntegrationAssignmentsAsync(
    ICollection<OrganizationIntegrationInstance> assignments)
    {
        _context.OrganizationIntegrationInstances.RemoveRange(assignments);
        return Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}