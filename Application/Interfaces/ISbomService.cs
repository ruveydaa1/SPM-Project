using Application.DTOs.Sboms;

namespace Application.Interfaces;

public interface ISbomService
{
    Task<int> SaveSbomAsync(SaveSbomRequest request);

    Task<List<SbomResponse>> GetByAssetIdAsync(int assetId);

    Task<string?> GetContentAsync(int id);

    Task<(string FileName, string Content)?> GetDownloadAsync(int id);
}