namespace Domain.Entities;

public class Sbom
{
    public int Id { get; set; }

    public int AssetId { get; set; }

    public int? ScanRunId { get; set; }

    public string Format { get; set; } = "CycloneDX";

    public string FilePath { get; set; } = string.Empty;

    public string FileName { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public Asset? Asset { get; set; }

    public ScanRun? ScanRun { get; set; }
}