using Domain.Entities;
using Application.DTOs.Findings;
namespace Application.Interfaces;

public interface IFindingRepository
{
    // Belirli bir asset'in en son scan'ine ait findingleri getirir.
    Task<List<Finding>> GetByAssetIdAsync(
    int assetId,
    int? startedByUserId);

    // Sistemdeki tum scan'lerden gelen findingleri getirir.
    Task<List<Finding>> GetAllAsync();

    Task<List<Finding>> GetFilteredAsync(
   FindingFilterDto filters,
   List<int>? assetIds);

    Task<Finding?> GetByIdAsync(int id);

    // Yeni finding kayitlarini ekler.
    Task AddRangeAsync(List<Finding> findings);

    Task<DashboardSummaryDto> GetDashboardSummaryAsync(
        List<int>? assetIds,
        int? startedByUserId);

    // Yapilan degisiklikleri veritabanina kaydeder.
    Task SaveChangesAsync();
}