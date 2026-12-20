
namespace Application.DTOs.Findings;

public class FindingResponseDto
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public int ScanRunId { get; set; }

    public string CheckId { get; set; } = string.Empty;
    public string Identifier { get; set; } = string.Empty;
    public string IdentifierType { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Path { get; set; } = string.Empty;

    public int? StartLine { get; set; }
    public int? StartColumn { get; set; }
    public int? EndLine { get; set; }
    public int? EndColumn { get; set; }

    public string Message { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Severity { get; set; } = string.Empty;
    public decimal? CvssScore { get; set; }

    public string PackageName { get; set; } = string.Empty;
    public string InstalledVersion { get; set; } = string.Empty;
    public string FixedVersion { get; set; } = string.Empty;

    public string Status { get; set; } = string.Empty;
    public string Confidence { get; set; } = string.Empty;
    public string Impact { get; set; } = string.Empty;
    public string Cwe { get; set; } = string.Empty;
    public string Owasp { get; set; } = string.Empty;
    public string VulnerabilityClass { get; set; } = string.Empty;
    public string Reference { get; set; } = string.Empty;

    public DateTime CreatedAt { get; set; }

    public AssetSummaryDto? Asset { get; set; }
    public ScanRunSummaryDto? ScanRun { get; set; }
}

public class AssetSummaryDto
{
    public int Id { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Type { get; set; } = string.Empty;
    public string Url { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
    public int? CreatedByUserId { get; set; }
    public int? AssignedToUserId { get; set; }
}

public class ScanRunSummaryDto
{
    public int Id { get; set; }
    public int AssetId { get; set; }
    public int? StartedByUserId { get; set; }
    public string Scanner { get; set; } = string.Empty;
    public string Source { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public DateTime StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
    public string Error { get; set; } = string.Empty;
}
