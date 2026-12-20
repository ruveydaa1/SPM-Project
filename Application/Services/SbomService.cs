
using Application.DTOs.Sboms;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class SbomService : ISbomService
{
    private readonly ISbomRepository _sbomRepository;
    private readonly IAssetRepository _assetRepository;
    private readonly IScanRunRepository _scanRunRepository;
    private readonly ISbomStorage _sbomStorage;
    private readonly IAssetService _assetService;

    public SbomService(
    ISbomRepository sbomRepository,
    ISbomStorage sbomStorage,
    IAssetService assetService,
    IScanRunRepository scanRunRepository,
    IAssetRepository assetRepository)
    {
        _sbomRepository = sbomRepository;
        _sbomStorage = sbomStorage;
        _assetService = assetService;
        _scanRunRepository = scanRunRepository;
        _assetRepository = assetRepository;
    }

    public async Task<int> SaveSbomAsync(
        SaveSbomRequest request,
        int currentUserId,
        bool isSuperAdmin)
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

        await EnsureAssetAccessAsync(
            request.AssetId,
            currentUserId,
            isSuperAdmin);

        Sbom? existingSbom = null;

        if (request.ScanRunId.HasValue)
        {
            existingSbom = await _sbomRepository
                .GetByScanRunIdAsync(request.ScanRunId.Value);
        }

        if (request.ScanRunId.HasValue)
        {
            var scanRun = await _scanRunRepository.GetByIdAsync(
                request.ScanRunId.Value);

            if (scanRun == null)
            {
                throw new InvalidOperationException(
                    "The specified scan run was not found.");
            }

            if (scanRun.AssetId != request.AssetId)
            {
                throw new InvalidOperationException(
                    "The scan run does not belong to the specified asset.");
            }
        }

        var (filePath, fileName) = await _sbomStorage.SaveAsync(
            request.AssetId,
            request.ScanRunId,
            request.SbomContent);

        if (existingSbom != null)
        {
            // Aynı ScanRun için mevcut SBOM güncellenir.
            // Önce mevcut SBOM'un da aynı asset'e ait olduğunu kontrol et.
            if (existingSbom.AssetId != request.AssetId)
            {
                throw new InvalidOperationException(
                    "ScanRun ile SBOM asset bilgileri uyuşmuyor.");
            }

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

    public async Task<int> SaveInternalSbomAsync(
    SaveSbomRequest request)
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
                "SBOM kaydedilecek Asset bulunamadı.");
        }

        if (asset.Organization == null || !asset.Organization.IsActive)
        {
            throw new UnauthorizedAccessException(
                "Asset'in organizasyonu aktif değil.");
        }

        if (request.ScanRunId.HasValue)
        {
            var scanRun = await _scanRunRepository.GetByIdAsync(
                request.ScanRunId.Value);

            if (scanRun == null)
            {
                throw new InvalidOperationException(
                    "The specified scan run was not found.");
            }

            if (scanRun.AssetId != request.AssetId)
            {
                throw new InvalidOperationException(
                    "The scan run does not belong to the specified asset.");
            }
        }

        Sbom? existingSbom = null;

        if (request.ScanRunId.HasValue)
        {
            existingSbom = await _sbomRepository
                .GetByScanRunIdAsync(request.ScanRunId.Value);
        }

        if (existingSbom != null &&
            existingSbom.AssetId != request.AssetId)
        {
            throw new InvalidOperationException(
                "ScanRun ile SBOM asset bilgileri uyuşmuyor.");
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

    private async Task EnsureAssetAccessAsync(
        int assetId,
        int currentUserId,
        bool isSuperAdmin)
    {
        var asset = await _assetService.GetAssetAsync(
            assetId,
            currentUserId,
            isSuperAdmin);

        if (asset == null)
        {
            throw new UnauthorizedAccessException(
                "Asset bulunamadı veya erişim yetkiniz yok.");
        }
    }

    public async Task<List<SbomResponse>> GetByAssetIdAsync(
        int assetId,
        int currentUserId,
        bool isSuperAdmin)
    {
        await EnsureAssetAccessAsync(
            assetId,
            currentUserId,
            isSuperAdmin);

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

    public async Task<string?> GetContentAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var sbom = await _sbomRepository.GetByIdAsync(id);

        if (sbom == null)
            return null;

        await EnsureAssetAccessAsync(
            sbom.AssetId,
            currentUserId,
            isSuperAdmin);

        return await _sbomStorage.GetAsync(sbom.FilePath);
    }

    public async Task<(string FileName, string Content)?> GetDownloadAsync(
        int id,
        int currentUserId,
        bool isSuperAdmin)
    {
        var sbom = await _sbomRepository.GetByIdAsync(id);

        if (sbom == null)
            return null;

        await EnsureAssetAccessAsync(
            sbom.AssetId,
            currentUserId,
            isSuperAdmin);

        var content = await _sbomStorage.GetAsync(sbom.FilePath);

        if (content == null)
            return null;

        return (sbom.FileName, content);
    }
}
