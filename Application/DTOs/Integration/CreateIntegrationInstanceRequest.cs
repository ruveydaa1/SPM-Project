namespace Application.DTOs.Integration;

public class CreateIntegrationInstanceRequest
{
    public string Name { get; set; } = string.Empty;

    public string Endpoint { get; set; } = string.Empty;

    public string DeploymentType { get; set; } = string.Empty;
}
