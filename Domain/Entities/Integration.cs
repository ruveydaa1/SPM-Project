namespace Domain.Entities;

public class Integration
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Logo { get; set; } = string.Empty;

    public bool IsActive { get; set; } = true;

    public ICollection<IntegrationInstance> Instances { get; set; }
        = new List<IntegrationInstance>();

    public ICollection<OrganizationIntegrationInstance> OrganizationAssignments { get; set; }
        = new List<OrganizationIntegrationInstance>();
}
