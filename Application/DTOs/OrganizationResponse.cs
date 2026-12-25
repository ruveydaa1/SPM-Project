namespace Application.DTOs;

public class OrganizationResponse
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public bool IsActive { get; set; }

    public DateTime CreatedAt { get; set; }

    public int UserCount { get; set; }

    public int AssetCount { get; set; }

    public List<OrganizationIntegrationInstanceResponse> IntegrationInstances { get; set; } = new();
}