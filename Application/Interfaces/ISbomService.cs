using Application.DTOs.Sboms;

namespace Application.Interfaces;

public interface ISbomService
{
    Task<int> SaveSbomAsync(SaveSbomRequest request);

    Task<List<SbomResponse>> GetByAssetIdAsync(
        int assetId, int? userId, bool includeAll);

    Task<string?> GetContentAsync(
        int id, int? userId, bool includeAll);

    Task<(string FileName, string Content)?> GetDownloadAsync(
        int id, int? userId, bool includeAll);
}