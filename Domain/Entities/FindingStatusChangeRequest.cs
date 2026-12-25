namespace Domain.Entities;

public class FindingStatusChangeRequest
{
    public int Id { get; set; }

    public int FindingId { get; set; }

    public string CurrentStatus { get; set; } = string.Empty;

    public string RequestedStatus { get; set; } = string.Empty;

    public string RequestReason { get; set; } = string.Empty;

    public int RequestedByUserId { get; set; }

    public DateTime RequestedAt { get; set; } = DateTime.UtcNow;

    public string ApprovalStatus { get; set; } = "Pending";

    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    public string? DecisionReason { get; set; }

    public Finding? Finding { get; set; }

    public User? RequestedByUser { get; set; }

    public User? ReviewedByUser { get; set; }
}