
namespace Domain.Entities;

public class FindingTracking
{
    public int Id { get; set; }

    public int AssetId { get; set; }

    // Aynı güvenlik problemini sonraki taramalarda tanımak için.
    public string Fingerprint { get; set; } = string.Empty;

    // Pending, Approved, Rejected
    public string ApprovalStatus { get; set; } = "Pending";

    // Onay veya ret işlemini yapan kullanıcı.
    public int? ReviewedByUserId { get; set; }

    public DateTime? ReviewedAt { get; set; }

    // Yalnızca reddedilen bulgularda kullanılacak.
    public string? RejectionReason { get; set; }

    public DateTime FirstSeenAt { get; set; } = DateTime.UtcNow;

    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;

    public Asset? Asset { get; set; }

    public User? ReviewedByUser { get; set; }

    public ICollection<Finding> Findings { get; set; }
        = new List<Finding>();
}
