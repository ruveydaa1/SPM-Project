namespace Application.DTOs.Integration;

public class IntegrationDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Description { get; set; } = string.Empty;

    public string Logo { get; set; } = string.Empty;

    public bool IsActive { get; set; }

    public List<IntegrationInstanceDto> Instances { get; set; } = new();
}

public class IntegrationInstanceDto
{
    public int Id { get; set; }

    public string Name { get; set; } = string.Empty;

    public string Endpoint { get; set; } = string.Empty;

    public string DeploymentType { get; set; } = string.Empty;
}
