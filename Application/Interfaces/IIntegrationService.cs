using Application.DTOs.Integration;

namespace Application.Interfaces;

public interface IIntegrationService
{
    Task<List<IntegrationDto>> GetAllAsync();

    Task UpdateStatusAsync(int id, bool isActive);

    Task AddInstanceAsync(
        int integrationId,
        CreateIntegrationInstanceRequest request);

    Task UpdateInstanceAsync(
        int integrationId,
        int instanceId,
        UpdateIntegrationInstanceRequest request);

    Task DeleteInstanceAsync(
        int integrationId,
        int instanceId);
}
