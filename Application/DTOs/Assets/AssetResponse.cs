namespace Application.DTOs.Assets;

public class AssetResponse
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Type { get; set; } = string.Empty;

    public string Url { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public DateTime UpdatedAt { get; set; }

    public string? CreatedByUserName { get; set; }

    public string? AssignedToUserName { get; set; }

    public int? CreatedByUserId { get; set; }

    public int? AssignedToUserId { get; set; }
    public int OrganizationId { get; set; }
    public string? OrganizationName { get; set; }
}