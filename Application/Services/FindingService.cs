using Application.Interfaces;
using Domain.Entities;
using Application.DTOs.Findings;
namespace Application.Services;

public class FindingService : IFindingService
{
    private readonly IFindingRepository _findingRepository;

    public FindingService(IFindingRepository findingRepository)
    {
        _findingRepository = findingRepository;
    }

    public async Task<List<Finding>> GetByAssetIdAsync(
    int assetId,
    int? startedByUserId)
    {
        return await _findingRepository.GetByAssetIdAsync(
            assetId,
            startedByUserId);
    }

    // Sistemdeki tum finding'leri repository uzerinden getirir.
    public async Task<List<Finding>> GetAllAsync()
    {
        return await _findingRepository.GetAllAsync();
    }

    public async Task<List<Finding>> GetFilteredAsync(
    FindingFilterDto filters,
    List<int>? assetIds)
    {
        return await _findingRepository.GetFilteredAsync(filters, assetIds);
    }

    public async Task<Finding?> GetByIdAsync(int id)
    {
        return await _findingRepository.GetByIdAsync(id);
    }
}