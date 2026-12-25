namespace Application.DTOs.Approval;

public class FindingStatusChangeRequestResponseDto
{
    public int Id { get; set; }

    public int FindingId { get; set; }
    public int AssetId { get; set; }
    public string? AssetName { get; set; }

    public string? Title { get; set; }
    public string? Severity { get; set; }
    public string? Category { get; set; }
    public string? Path { get; set; }
    public string? Scanner { get; set; }

    public string CurrentStatus { get; set; } = string.Empty;
    public string RequestedStatus { get; set; } = string.Empty;

    public string RequestReason { get; set; } = string.Empty;

    public int RequestedByUserId { get; set; }
    public string? RequestedByName { get; set; }
    public DateTime RequestedAt { get; set; }

    public string ApprovalStatus { get; set; } = string.Empty;

    public int? ReviewedByUserId { get; set; }
    public string? ReviewedByName { get; set; }
    public DateTime? ReviewedAt { get; set; }

    public string? DecisionReason { get; set; }
}
