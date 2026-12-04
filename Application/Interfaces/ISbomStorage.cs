namespace Application.Interfaces;

public interface ISbomStorage
{
    Task<(string FilePath, string FileName)> SaveAsync(
        int assetId,
        int? scanRunId,
        string content,
        CancellationToken cancellationToken = default);

    Task<string?> GetAsync(
        string filePath,
        CancellationToken cancellationToken = default);
}