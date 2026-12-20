using Domain.Entities;

namespace Application.Interfaces;

public interface IOrganizationRepository
{
    Task<List<Organization>> GetAllAsync();
    Task<Organization?> GetByIdAsync(int id);
    Task<bool> NameExistsAsync(string name, int? excludeId = null);
    Task AddAsync(Organization organization);
    Task UpdateAsync(Organization organization);
    Task<int> GetUserCountAsync(int organizationId);
    Task<int> GetAssetCountAsync(int organizationId);
    Task<Dictionary<int, int>> GetUserCountsAsync();
    Task<Dictionary<int, int>> GetAssetCountsAsync();
    Task SaveChangesAsync();
}