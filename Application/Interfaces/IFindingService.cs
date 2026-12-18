using Domain.Entities;
using Application.DTOs.Findings;
namespace Application.Interfaces;

public interface IFindingService
{
    // Belirli bir asset'in en son scan'ine ait finding'leri getirir.
    Task<List<Finding>> GetByAssetIdAsync(
    int assetId,
    int? startedByUserId);

    // Sistemdeki tum finding'leri getirir.
    Task<List<Finding>> GetAllAsync();

    Task<List<Finding>> GetFilteredAsync(
    FindingFilterDto filters,
    List<int>? assetIds);

    Task<Finding?> GetByIdAsync(int id);

    Task<Finding?> UpdateStatusAsync(int id, string status);

    Task<DashboardSummaryDto> GetDashboardSummaryAsync(
    List<int>? assetIds,
    int? startedByUserId);
}