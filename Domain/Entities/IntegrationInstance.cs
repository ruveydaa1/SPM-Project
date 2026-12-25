namespace Domain.Entities;

public class IntegrationInstance
{
    public int Id { get; set; }

    public int IntegrationId { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Endpoint { get; set; } = string.Empty;

    public Integration Integration { get; set; } = null!;
    public ICollection<OrganizationIntegrationInstance> OrganizationAssignments { get; set; }
    = new List<OrganizationIntegrationInstance>();
}
