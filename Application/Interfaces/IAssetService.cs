using Application.DTOs.Assets;

namespace Application.Interfaces;

public interface IAssetService
{
    Task<List<AssetResponse>> GetAssetsAsync(
        int currentUserId,
        bool isSuperAdmin);

    Task<AssetResponse?> GetAssetAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin);

    Task<int> CreateAssetAsync(
        CreateAssetRequest request,
        int createdByUserId,
        bool isSuperAdmin);

    Task UpdateAssetAsync(
        int id,
        UpdateAssetRequest request,
        int currentUserId,
        bool isSuperAdmin);

    Task DeleteAssetAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin);

    Task AssignAssetAsync(
        int id,
        int? assignedToUserId,
        int currentUserId,
        bool isSuperAdmin);
}