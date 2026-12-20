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

    public async Task<Finding?> UpdateStatusAsync(int id, string status)
    {
        var allowedStatuses = new[]
        {
        "Open",
        "In Progress",
        "Resolved",
        "FalsePositive",
        "Wont Fix"
    };

        var normalizedStatus = allowedStatuses.FirstOrDefault(
            s => string.Equals(
                s,
                status?.Trim(),
                StringComparison.OrdinalIgnoreCase
            )
        );

        if (normalizedStatus == null)
        {
            throw new ArgumentException("Invalid finding status.");
        }

        var finding = await _findingRepository.GetByIdAsync(id);

        if (finding == null)
        {
            return null;
        }

        finding.Status = normalizedStatus;

        await _findingRepository.SaveChangesAsync();

        return finding;
    }

    public async Task<DashboardSummaryDto> GetDashboardSummaryAsync(
    List<int>? assetIds,
    int? startedByUserId)
    {
        return await _findingRepository.GetDashboardSummaryAsync(
            assetIds,
            startedByUserId);
    }

}