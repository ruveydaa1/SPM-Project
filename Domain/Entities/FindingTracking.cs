
namespace Domain.Entities;

public class FindingTracking
{
    public int Id { get; set; }

    public int AssetId { get; set; }

    // Aynı güvenlik problemini sonraki taramalarda tanımak için.
    public string Fingerprint { get; set; } = string.Empty;

    public DateTime FirstSeenAt { get; set; } = DateTime.UtcNow;

    public DateTime LastSeenAt { get; set; } = DateTime.UtcNow;

    public Asset? Asset { get; set; }

    public ICollection<Finding> Findings { get; set; }
        = new List<Finding>();
}
