using Application.DTOs.Assets;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class AssetService : IAssetService
{
    private readonly IAssetRepository _assetRepository;
    private readonly IUserRepository _userRepository;
    private readonly IOrganizationRepository _organizationRepository;

    public AssetService(
        IAssetRepository assetRepository,
        IUserRepository userRepository,
        IOrganizationRepository organizationRepository)
    {
        _assetRepository = assetRepository;
        _userRepository = userRepository;
        _organizationRepository = organizationRepository;
    }

    public async Task<List<AssetResponse>> GetAssetsAsync(
        int currentUserId,
        bool isSuperAdmin)
    {
        if (isSuperAdmin)
        {
            var allAssets = await _assetRepository.GetAllAsync(
                null, null, true);

            var allResponses = new List<AssetResponse>();

            foreach (var asset in allAssets)
                allResponses.Add(await MapToResponseAsync(asset));

            return allResponses;
        }

        var currentUser = await GetActiveOrganizationUserAsync(currentUserId);
        var isAdmin = IsAdmin(currentUser);

        var assets = await _assetRepository.GetAllAsync(
            currentUser.OrganizationId,
            currentUserId,
            isAdmin);

        var responses = new List<AssetResponse>();

        foreach (var asset in assets)
            responses.Add(await MapToResponseAsync(asset));

        return responses;
    }

    public async Task<AssetResponse?> GetAssetAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
            return null;

        if (!isSuperAdmin)
        {
            var currentUser =
                await GetActiveOrganizationUserAsync(currentUserId);

            if (asset.OrganizationId != currentUser.OrganizationId)
                return null;

            if (!IsAdmin(currentUser) &&
                asset.CreatedByUserId != currentUserId &&
                asset.AssignedToUserId != currentUserId)
            {
                return null;
            }
        }

        return await MapToResponseAsync(asset);
    }

    public async Task<int> CreateAssetAsync(
        CreateAssetRequest request,
        int createdByUserId,
        bool isSuperAdmin)
    {
        int organizationId;

        if (isSuperAdmin)
        {
            if (!request.OrganizationId.HasValue)
            {
                throw new InvalidOperationException(
                    "SuperAdmin asset oluştururken organizasyon seçmelidir.");
            }

            organizationId = request.OrganizationId.Value;
        }
        else
        {
            var currentUser =
                await GetActiveOrganizationUserAsync(createdByUserId);

            organizationId = currentUser.OrganizationId!.Value;
        }

        var organization =
            await _organizationRepository.GetByIdAsync(organizationId);

        if (organization == null || !organization.IsActive)
        {
            throw new InvalidOperationException(
                "Aktif bir organizasyon seçilmelidir.");
        }

        var asset = new Asset
        {
            Name = request.Name,
            Type = request.Type,
            Url = request.Url,
            Description = request.Description,
            OrganizationId = organizationId,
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
        UpdateAssetRequest request,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await GetAssetForManagementAsync(
            id, currentUserId, isSuperAdmin);

        asset.Name = request.Name;
        asset.Type = request.Type;
        asset.Url = request.Url;
        asset.Description = request.Description;
        asset.IsActive = request.IsActive;
        asset.UpdatedAt = DateTime.UtcNow;

        await _assetRepository.UpdateAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }

    public async Task DeleteAssetAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await GetAssetForManagementAsync(
            id, currentUserId, isSuperAdmin);

        await _assetRepository.DeleteAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }

    public async Task AssignAssetAsync(
        int id,
        int? assignedToUserId,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await GetAssetForManagementAsync(
            id, currentUserId, isSuperAdmin);

        if (assignedToUserId.HasValue)
        {
            var assignedUser = await _userRepository.GetByIdAsync(
                assignedToUserId.Value);

            if (assignedUser == null)
            {
                throw new InvalidOperationException(
                    "Atanacak kullanıcı bulunamadı.");
            }

            if (!assignedUser.IsActive)
            {
                throw new InvalidOperationException(
                    "Pasif kullanıcıya asset atanamaz.");
            }

            if (assignedUser.OrganizationId != asset.OrganizationId)
            {
                throw new InvalidOperationException(
                    "Asset yalnızca kendi organizasyonundaki kullanıcılara atanabilir.");
            }
        }

        asset.AssignedToUserId = assignedToUserId;
        asset.UpdatedAt = DateTime.UtcNow;

        await _assetRepository.UpdateAsync(asset);
        await _assetRepository.SaveChangesAsync();
    }

    private async Task<User> GetActiveOrganizationUserAsync(int userId)
    {
        var user = await _userRepository.GetByIdAsync(userId);

        if (user == null || !user.OrganizationId.HasValue)
        {
            throw new InvalidOperationException(
                "Kullanıcının organizasyon bilgisi bulunamadı.");
        }

        var organization = await _organizationRepository.GetByIdAsync(
            user.OrganizationId.Value);

        if (organization == null || !organization.IsActive)
        {
            throw new InvalidOperationException(
                "Kullanıcının organizasyonu aktif değil.");
        }

        return user;
    }

    private static bool IsAdmin(User user)
    {
        return user.UserRoles.Any(ur =>
            ur.Role.Name == "Admin");
    }

    private async Task<Asset> GetAssetForManagementAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await _assetRepository.GetByIdAsync(id);

        if (asset == null)
        {
            throw new InvalidOperationException(
                "Asset bulunamadı.");
        }

        if (isSuperAdmin)
            return asset;

        var currentUser =
            await GetActiveOrganizationUserAsync(currentUserId);

        if (asset.OrganizationId != currentUser.OrganizationId)
        {
            throw new InvalidOperationException(
                "Bu asset üzerinde işlem yapma yetkiniz yok.");
        }

        if (!IsAdmin(currentUser) &&
            asset.CreatedByUserId != currentUserId &&
            asset.AssignedToUserId != currentUserId)
        {
            throw new InvalidOperationException(
                "Bu asset üzerinde işlem yapma yetkiniz yok.");
        }

        return asset;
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
                : $"{assignedUser.FirstName} {assignedUser.LastName}",
            OrganizationId = asset.OrganizationId,
            OrganizationName = asset.Organization?.Name
        };
    }
}
