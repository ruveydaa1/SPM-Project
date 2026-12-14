using Domain.Entities;

namespace Application.Interfaces;

public interface IScanRunRepository
{
    Task<List<ScanRun>> GetAllAsync();

    Task<ScanRun?> GetByIdAsync(int id);

    Task<List<ScanRun>> GetByAssetIdAsync(int assetId);
    Task<List<ScanRun>> GetByAssetIdsAsync(List<int> assetIds);
    Task AddAsync(ScanRun scanRun);

    Task SaveChangesAsync();
}