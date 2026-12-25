using System.ComponentModel.DataAnnotations;

namespace Application.DTOs;

public class UpdateOrganizationRequest
{
    [Required(ErrorMessage = "Organization name is required.")]
    [MaxLength(200, ErrorMessage = "Organization name cannot exceed 200 characters.")]
    public string Name { get; set; } = string.Empty;

    [MaxLength(1000, ErrorMessage = "Description cannot exceed 1000 characters.")]
    public string? Description { get; set; }
    
    public List<OrganizationIntegrationInstanceRequest>? IntegrationInstances { get; set; }
}