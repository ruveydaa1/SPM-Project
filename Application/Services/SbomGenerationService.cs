using Application.DTOs.Sboms;
using Application.Interfaces;

namespace Application.Services;

public class SbomGenerationService : ISbomGenerationService
{
    private readonly IAssetRepository _assetRepository;
    private readonly ISbomGenerationMessageProducer _messageProducer;

    public SbomGenerationService(
        IAssetRepository assetRepository,
        ISbomGenerationMessageProducer messageProducer)
    {
        _assetRepository = assetRepository;
        _messageProducer = messageProducer;
    }

    public async Task GenerateSbomAsync(
        GenerateSbomRequest request)
    {
        if (request.AssetId <= 0)
        {
            throw new ArgumentException("Invalid AssetId.");
        }

        var asset = await _assetRepository.GetByIdAsync(
            request.AssetId);

        if (asset == null)
        {
            throw new InvalidOperationException(
                "Asset not found.");
        }

        if (!asset.IsActive)
        {
            throw new InvalidOperationException(
                "Inactive assets cannot generate SBOM.");
        }

        if (string.IsNullOrWhiteSpace(asset.Url))
        {
            throw new InvalidOperationException(
                "Asset repository URL is missing.");
        }

        await _messageProducer.SendAsync(
            asset.Id,
            asset.Url);
    }
}