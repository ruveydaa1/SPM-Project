using Application.DTOs.Assets;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class AssetService : IAssetService
{
    private readonly IAssetRepository _assetRepository;
    private readonly IUserRepository _userRepository;

    public AssetService(
        IAssetRepository assetRepository,
        IUserRepository userRepository)
    {
        _assetRepository = assetRepository;
        _userRepository = userRepository;
    }


    public async Task<List<AssetResponse>> GetAssetsAsync(
        int? userId,
        bool includeAll)
    {
        var assets = await _assetRepository.GetAllAsync(userId, includeAll);

        var responses = new List<AssetResponse>();

        foreach (var asset in assets)
        {
            var response = await MapToResponseAsync(asset);
            responses.Add(response);
        }

        return responses;
    }

    public async Task<AssetResponse?> GetAssetAsync(int id, int? userId, bool includeAll)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
        {
            return null;
        }

        if (!includeAll &&
            asset.CreatedByUserId != userId &&
            asset.AssignedToUserId != userId)
        {
            return null;
        }

        return await MapToResponseAsync(asset);
    }

    public async Task<int> CreateAssetAsync(
    CreateAssetRequest request,
    int createdByUserId)
    {
        var asset = new Asset
        {
            Name = request.Name,
            Type = request.Type,
            Url = request.Url,
            Description = request.Description,
            CreatedByUserId = createdByUserId,
            AssignedToUserId = null,
            IsActive = true,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        await _assetRepository.AddAsync(asset);
        await _assetRepository.SaveChangesAsync();

        return asset.Id;
    }

    public async Task UpdateAssetAsync(
        int id,
        UpdateAssetRequest request)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
        {
            throw new InvalidOperationException(
                "Asset bulunamadÄ±.");
        }

        asset.Name = request.Name;
        asset.Type = request.Type;
        asset.Url = request.Url;
        asset.Description = request.Description;
        asset.IsActive = request.IsActive;
        asset.UpdatedAt = DateTime.UtcNow;

        await _assetRepository.UpdateAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }

    public async Task DeleteAssetAsync(int id)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
        {
            throw new InvalidOperationException(
                "Asset not found.");
        }

        await _assetRepository.DeleteAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }

    public async Task AssignAssetAsync(int id, int? assignedToUserId)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
        {
            throw new InvalidOperationException("Asset bulunamadı.");
        }

        if (assignedToUserId.HasValue)
        {
            var user = await _userRepository.GetByIdAsync(
                assignedToUserId.Value);

            if (user == null)
            {
                throw new InvalidOperationException(
                    "Atanacak kullanıcı bulunamadı.");
            }

            if (!user.IsActive)
            {
                throw new InvalidOperationException(
                    "Pasif kullanıcıya asset atanamaz.");
            }
        }

        asset.AssignedToUserId = assignedToUserId;
        asset.UpdatedAt = DateTime.UtcNow;

        await _assetRepository.UpdateAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }
    private async Task<AssetResponse> MapToResponseAsync(Asset asset)
    {
        var creator = asset.CreatedByUserId.HasValue
            ? await _userRepository.GetByIdAsync(asset.CreatedByUserId.Value)
            : null;

        var assignedUser = asset.AssignedToUserId.HasValue
            ? await _userRepository.GetByIdAsync(asset.AssignedToUserId.Value)
            : null;

        return new AssetResponse
        {
            Id = asset.Id,
            Name = asset.Name,
            Type = asset.Type,
            Url = asset.Url,
            Description = asset.Description,
            IsActive = asset.IsActive,
            CreatedAt = asset.CreatedAt,
            UpdatedAt = asset.UpdatedAt,
            CreatedByUserId = asset.CreatedByUserId,
            AssignedToUserId = asset.AssignedToUserId,

            CreatedByUserName = creator == null
                ? null
                : $"{creator.FirstName} {creator.LastName}",

            AssignedToUserName = assignedUser == null
                ? null
                : $"{assignedUser.FirstName} {assignedUser.LastName}"
        };
    }
}