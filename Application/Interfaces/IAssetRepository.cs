using Domain.Entities;

namespace Application.Interfaces;

public interface IAssetRepository
{
    Task<List<Asset>> GetAllAsync(
    int? organizationId,
    int? userId,
    bool includeAll);

    Task<Asset?> GetByIdAsync(int id);

    Task AddAsync(Asset asset);

    Task UpdateAsync(Asset asset);

    Task DeleteAsync(Asset asset);

    Task SaveChangesAsync();
}