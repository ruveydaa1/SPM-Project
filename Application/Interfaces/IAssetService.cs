using Application.DTOs.Assets;

namespace Application.Interfaces;

public interface IAssetService
{
    Task<List<AssetResponse>> GetAssetsAsync(int? userId, bool includeAll);

    Task<AssetResponse?> GetAssetAsync(int id, int? userId, bool includeAll);

    Task<int> CreateAssetAsync(
    CreateAssetRequest request,
    int createdByUserId);
    Task UpdateAssetAsync(int id, UpdateAssetRequest request);

    Task DeleteAssetAsync(int id);

    Task AssignAssetAsync(int id, int? assignedToUserId);
}