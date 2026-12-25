namespace Domain.Entities;

public class OrganizationIntegrationInstance
{
    public int Id { get; set; }

    public int OrganizationId { get; set; }
    public int IntegrationId { get; set; }
    public int IntegrationInstanceId { get; set; }

    public Organization Organization { get; set; } = null!;
    public Integration Integration { get; set; } = null!;
    public IntegrationInstance IntegrationInstance { get; set; } = null!;
}
