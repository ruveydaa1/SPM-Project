
namespace Application.DTOs.Findings;

public class FindingFilterDto
{
    public string? Search { get; set; }

    public string? Severity { get; set; }

    public string? Scanner { get; set; }

    public int? AssetId { get; set; }
    
    public int? UserId { get; set; }

    public string? Status { get; set; }

    public string? Category { get; set; }

    public string? Cwe { get; set; }
}
