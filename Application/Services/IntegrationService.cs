using Application.DTOs.Integration;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class IntegrationService : IIntegrationService
{
    private readonly IIntegrationRepository _integrationRepository;

    public IntegrationService(IIntegrationRepository integrationRepository)
    {
        _integrationRepository = integrationRepository;
    }

    public async Task<List<IntegrationDto>> GetAllAsync()
    {
        var integrations = await _integrationRepository.GetAllAsync();

        return integrations.Select(integration => new IntegrationDto
        {
            Id = integration.Id,
            Name = integration.Name,
            Description = integration.Description,
            Logo = integration.Logo,
            IsActive = integration.IsActive,
            Instances = integration.Instances.Select(instance =>
                new IntegrationInstanceDto
                {
                    Id = instance.Id,
                    Name = instance.Name,
                    Endpoint = instance.Endpoint
                }).ToList()
        }).ToList();
    }

    public async Task UpdateStatusAsync(int id, bool isActive)
    {
        var integration = await _integrationRepository.GetByIdAsync(id);

        if (integration == null)
            throw new KeyNotFoundException("Integration not found.");

        integration.IsActive = isActive;

        await _integrationRepository.SaveChangesAsync();
    }

    public async Task AddInstanceAsync(
        int integrationId,
        CreateIntegrationInstanceRequest request)
    {
        var integration = await _integrationRepository.GetByIdAsync(integrationId);

        if (integration == null)
            throw new KeyNotFoundException("Integration not found.");

        ValidateInstance(request.Name, request.Endpoint);

        var instance = new IntegrationInstance
        {
            IntegrationId = integrationId,
            Name = request.Name.Trim(),
            Endpoint = request.Endpoint.Trim()
        };

        await _integrationRepository.AddInstanceAsync(instance);
        await _integrationRepository.SaveChangesAsync();
    }

    public async Task UpdateInstanceAsync(
        int integrationId,
        int instanceId,
        UpdateIntegrationInstanceRequest request)
    {
        var integration = await _integrationRepository.GetByIdAsync(integrationId);

        if (integration == null)
            throw new KeyNotFoundException("Integration not found.");

        var instance = await _integrationRepository.GetInstanceByIdAsync(instanceId);

        if (instance == null || instance.IntegrationId != integrationId)
            throw new KeyNotFoundException("Integration instance not found.");

        ValidateInstance(request.Name, request.Endpoint);

        instance.Name = request.Name.Trim();
        instance.Endpoint = request.Endpoint.Trim();

        await _integrationRepository.SaveChangesAsync();
    }

    public async Task DeleteInstanceAsync(int integrationId, int instanceId)
    {
        var integration = await _integrationRepository.GetByIdAsync(integrationId);

        if (integration == null)
            throw new KeyNotFoundException("Integration not found.");

        var instance = await _integrationRepository.GetInstanceByIdAsync(instanceId);

        if (instance == null || instance.IntegrationId != integrationId)
            throw new KeyNotFoundException("Integration instance not found.");

        var isAssigned = await _integrationRepository.IsInstanceAssignedAsync(instanceId);

        if (isAssigned)
            throw new InvalidOperationException(
                "This instance is assigned to one or more organizations and cannot be deleted.");

        await _integrationRepository.DeleteInstanceAsync(instance);
        await _integrationRepository.SaveChangesAsync();
    }

    private static void ValidateInstance(string name, string endpoint)
    {
        if (string.IsNullOrWhiteSpace(name))
            throw new ArgumentException("Instance name is required.");

        if (string.IsNullOrWhiteSpace(endpoint))
            throw new ArgumentException("Instance endpoint is required.");
    }
}
