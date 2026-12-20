using Application.DTOs;

namespace Application.Interfaces;

public interface IOrganizationService
{
    Task<List<OrganizationResponse>> GetOrganizationsAsync();
    Task<OrganizationResponse?> GetOrganizationAsync(int id);
    Task<int> CreateOrganizationAsync(CreateOrganizationRequest request);
    Task UpdateOrganizationAsync(int id, UpdateOrganizationRequest request);
    Task SetOrganizationStatusAsync(int id, bool isActive);
}