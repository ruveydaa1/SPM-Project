using Domain.Entities;

namespace Application.Interfaces;

public interface ISbomRepository
{
    Task<Sbom?> GetByScanRunIdAsync(int scanRunId);

    Task<List<Sbom>> GetByAssetIdAsync(int assetId);
    
    Task<Sbom?> GetByIdAsync(int id);

    Task AddAsync(Sbom sbom);

    Task UpdateAsync(Sbom sbom);

    Task SaveChangesAsync();
}