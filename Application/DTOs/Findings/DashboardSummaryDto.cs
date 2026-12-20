namespace Application.DTOs.Findings;

public class DashboardSummaryDto
{
    public int TotalFindings { get; set; }

    public int CriticalFindings { get; set; }
    public int HighFindings { get; set; }
    public int MediumFindings { get; set; }
    public int LowFindings { get; set; }

    public int OpenFindings { get; set; }
    public int InProgressFindings { get; set; }
    public int ResolvedFindings { get; set; }
    public int FalsePositiveFindings { get; set; }
    public int WontFixFindings { get; set; }

    public List<DashboardTopCriticalFindingDto> TopCriticalFindings { get; set; } = new();

    public List<DashboardScannerDistributionDto> ScannerDistribution { get; set; } = new();
}

public class DashboardTopCriticalFindingDto
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Severity { get; set; } = string.Empty;
    public decimal CvssScore { get; set; }
    public string Status { get; set; } = string.Empty;
    public string AssetName { get; set; } = string.Empty;
    public string Scanner { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
}

public class DashboardScannerDistributionDto
{
    public string Scanner { get; set; } = string.Empty;
    public int Count { get; set; }
}