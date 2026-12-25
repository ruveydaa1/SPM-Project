namespace Application.DTOs;

public class OrganizationIntegrationInstanceResponse
{
    public int IntegrationId { get; set; }

    public string IntegrationName { get; set; } = string.Empty;

    public bool IntegrationIsActive { get; set; }

    public int IntegrationInstanceId { get; set; }

    public string InstanceName { get; set; } = string.Empty;

    public string Endpoint { get; set; } = string.Empty;
}