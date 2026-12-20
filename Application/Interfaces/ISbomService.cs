using Application.DTOs.Sboms;

namespace Application.Interfaces;

public interface ISbomService
{
    Task<int> SaveSbomAsync(
        SaveSbomRequest request,
        int currentUserId,
        bool isSuperAdmin);

    Task<int> SaveInternalSbomAsync(SaveSbomRequest request);    

    Task<List<SbomResponse>> GetByAssetIdAsync(
        int assetId,
        int currentUserId,
        bool isSuperAdmin);

    Task<string?> GetContentAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin);

    Task<(string FileName, string Content)?> GetDownloadAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin);
}
