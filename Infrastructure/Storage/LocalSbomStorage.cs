using Application.Interfaces;
using Microsoft.AspNetCore.Hosting;
using Microsoft.Extensions.Configuration;
namespace Infrastructure.Storage;

public class LocalSbomStorage : ISbomStorage
{
    private readonly IConfiguration _configuration;
    private readonly IWebHostEnvironment _environment;

    public LocalSbomStorage(
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        _configuration = configuration;
        _environment = environment;
    }

    public async Task<(string FilePath, string FileName)> SaveAsync(
        int assetId,
        int? scanRunId,
        string content,
        CancellationToken cancellationToken = default)
    {
        var storagePath = _configuration["Sbom:StoragePath"];

        if (string.IsNullOrWhiteSpace(storagePath))
        {
            storagePath = Path.Combine(
                _environment.ContentRootPath,
                "Storage",
                "Sboms");
        }
        else if (!Path.IsPathRooted(storagePath))
        {
            storagePath = Path.Combine(
                _environment.ContentRootPath,
                storagePath);
        }

        var directory = Path.Combine(
            storagePath,
            assetId.ToString());

        Directory.CreateDirectory(directory);

        var fileName = scanRunId.HasValue
            ? $"scan-{scanRunId.Value}.json"
            : $"sbom-{Guid.NewGuid():N}.json";

        var filePath = Path.Combine(directory, fileName);

        await File.WriteAllTextAsync(
            filePath,
            content,
            cancellationToken);

        return (filePath, fileName);
    }

    public async Task<string?> GetAsync(
        string filePath,
        CancellationToken cancellationToken = default)
    {
        if (!File.Exists(filePath))
        {
            return null;
        }

        return await File.ReadAllTextAsync(
            filePath,
            cancellationToken);
    }
}