namespace Application.DTOs.Sboms;

public class SbomResponse
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public int? ScanRunId { get; set; }
    public string Format { get; set; } = string.Empty;
    public string FileName { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}