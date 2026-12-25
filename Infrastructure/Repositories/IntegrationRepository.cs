using Application.Interfaces;
using Domain.Entities;
using Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;

namespace Infrastructure.Repositories;

public class IntegrationRepository : IIntegrationRepository
{
    private readonly AppDbContext _context;

    public IntegrationRepository(AppDbContext context)
    {
        _context = context;
    }

    public async Task<List<Integration>> GetAllAsync()
    {
        return await _context.Integrations
            .Include(i => i.Instances)
            .OrderBy(i => i.Id)
            .ToListAsync();
    }

    public async Task<Integration?> GetByIdAsync(int id)
    {
        return await _context.Integrations
            .Include(i => i.Instances)
            .FirstOrDefaultAsync(i => i.Id == id);
    }

    public async Task<IntegrationInstance?> GetInstanceByIdAsync(int id)
    {
        return await _context.IntegrationInstances
            .FirstOrDefaultAsync(i => i.Id == id);
    }
    public async Task<List<IntegrationInstance>> GetInstancesByIdsAsync(List<int> ids)
    {
        return await _context.IntegrationInstances
            .Include(i => i.Integration)
            .Where(i => ids.Contains(i.Id))
            .ToListAsync();
    }

    public async Task<bool> IsInstanceAssignedAsync(int instanceId)
    {
        return await _context.OrganizationIntegrationInstances
            .AnyAsync(a => a.IntegrationInstanceId == instanceId);
    }
    public async Task AddInstanceAsync(IntegrationInstance instance)
    {
        await _context.IntegrationInstances.AddAsync(instance);
    }

    public Task DeleteInstanceAsync(IntegrationInstance instance)
    {
        _context.IntegrationInstances.Remove(instance);
        return Task.CompletedTask;
    }

    public async Task SaveChangesAsync()
    {
        await _context.SaveChangesAsync();
    }
}
