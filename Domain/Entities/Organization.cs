namespace Domain.Entities;

public class Organization
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string? Description { get; set; }

    public bool IsActive { get; set; } = true;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<User> Users { get; set; } = new List<User>();

    public ICollection<Asset> Assets { get; set; } = new List<Asset>();

    public ICollection<OrganizationIntegrationInstance> IntegrationInstances { get; set; }
    = new List<OrganizationIntegrationInstance>();
}