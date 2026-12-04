using Application.DTOs.Sboms;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class SbomService : ISbomService
{
    private readonly ISbomRepository _sbomRepository;
    private readonly ISbomStorage _sbomStorage;
    private readonly IAssetRepository _assetRepository;

    public SbomService(
        ISbomRepository sbomRepository,
        ISbomStorage sbomStorage,
        IAssetRepository assetRepository)
    {
        _sbomRepository = sbomRepository;
        _sbomStorage = sbomStorage;
        _assetRepository = assetRepository;
    }


    public async Task<int> SaveSbomAsync(SaveSbomRequest request)
    {
        if (!request.Success)
        {
            throw new InvalidOperationException(
                $"SBOM generation failed: {request.Error}");
        }

        if (request.AssetId <= 0)
        {
            throw new ArgumentException(
                "AssetId geçerli olmalıdır.");
        }

        if (request.ScanRunId.HasValue && request.ScanRunId.Value <= 0)
        {
            throw new ArgumentException(
                "ScanRunId geçerli olmalıdır.");
        }

        if (string.IsNullOrWhiteSpace(request.SbomContent))
        {
            throw new ArgumentException(
                "SBOM içeriği boş olamaz.");
        }

        var asset = await _assetRepository.GetByIdAsync(request.AssetId);

        if (asset == null)
        {
            throw new InvalidOperationException(
                "SBOM kaydı için belirtilen asset bulunamadı.");
        }

        Sbom? existingSbom = null;

        if (request.ScanRunId.HasValue)
        {
            existingSbom = await _sbomRepository
                .GetByScanRunIdAsync(request.ScanRunId.Value);
        }

        var (filePath, fileName) = await _sbomStorage.SaveAsync(
            request.AssetId,
            request.ScanRunId,
            request.SbomContent);

        if (existingSbom != null)
        {
            existingSbom.FilePath = filePath;
            existingSbom.FileName = fileName;
            existingSbom.Format = request.Format;
            existingSbom.CreatedAt = DateTime.UtcNow;

            await _sbomRepository.UpdateAsync(existingSbom);
            await _sbomRepository.SaveChangesAsync();

            return existingSbom.Id;
        }

        var sbom = new Sbom
        {
            AssetId = request.AssetId,
            ScanRunId = request.ScanRunId,
            Format = request.Format,
            FilePath = filePath,
            FileName = fileName,
            CreatedAt = DateTime.UtcNow
        };

        await _sbomRepository.AddAsync(sbom);
        await _sbomRepository.SaveChangesAsync();

        return sbom.Id;
    }

    public async Task<List<SbomResponse>> GetByAssetIdAsync(int assetId)
    {
        var sboms = await _sbomRepository.GetByAssetIdAsync(assetId);

        return sboms.Select(sbom => new SbomResponse
        {
            Id = sbom.Id,
            AssetId = sbom.AssetId,
            ScanRunId = sbom.ScanRunId,
            Format = sbom.Format,
            FileName = sbom.FileName,
            CreatedAt = sbom.CreatedAt
        }).ToList();
    }

    public async Task<string?> GetContentAsync(int id)
    {
        var sbom = await _sbomRepository.GetByIdAsync(id);

        if (sbom == null)
        {
            return null;
        }

        return await _sbomStorage.GetAsync(sbom.FilePath);
    }

    public async Task<(string FileName, string Content)?> GetDownloadAsync(int id)
    {
        var sbom = await _sbomRepository.GetByIdAsync(id);

        if (sbom == null)
        {
            return null;
        }

        var content = await _sbomStorage.GetAsync(sbom.FilePath);

        if (content == null)
        {
            return null;
        }

        return (sbom.FileName, content);
    }
}