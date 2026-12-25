using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class OrganizationService : IOrganizationService
{
    private readonly IOrganizationRepository _organizationRepository;
    private readonly IIntegrationRepository _integrationRepository;

    public OrganizationService(
        IOrganizationRepository organizationRepository,
        IIntegrationRepository integrationRepository)
    {
        _organizationRepository = organizationRepository;
        _integrationRepository = integrationRepository;
    }

    public async Task<List<OrganizationResponse>> GetOrganizationsAsync()
    {
        var organizations = await _organizationRepository.GetAllAsync();

        var userCounts = await _organizationRepository.GetUserCountsAsync();
        var assetCounts = await _organizationRepository.GetAssetCountsAsync();

        return organizations.Select(organization => new OrganizationResponse
        {
            Id = organization.Id,
            Name = organization.Name,
            Description = organization.Description,
            IsActive = organization.IsActive,
            CreatedAt = organization.CreatedAt,
            IntegrationInstances = MapIntegrationInstances(organization),
            UserCount = userCounts.GetValueOrDefault(organization.Id),
            AssetCount = assetCounts.GetValueOrDefault(organization.Id)
        }).ToList();
    }

    public async Task<OrganizationResponse?> GetOrganizationAsync(int id)
    {
        var organization = await _organizationRepository
    .GetByIdWithIntegrationInstancesAsync(id);

        if (organization == null)
            return null;

        return await MapToResponseAsync(organization);
    }

    public async Task<int> CreateOrganizationAsync(CreateOrganizationRequest request)
    {
        var name = request.Name.Trim();

        if (await _organizationRepository.NameExistsAsync(name))
            throw new InvalidOperationException("An organization with this name already exists.");

        var organization = new Organization
        {
            Name = name,
            Description = request.Description?.Trim(),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        if (request.IntegrationInstances != null)
        {
            var assignments = await BuildIntegrationAssignmentsAsync(
                request.IntegrationInstances
            );

            foreach (var assignment in assignments)
            {
                organization.IntegrationInstances.Add(assignment);
            }
        }

        await _organizationRepository.AddAsync(organization);
        await _organizationRepository.SaveChangesAsync();

        return organization.Id;
    }

    public async Task UpdateOrganizationAsync(int id, UpdateOrganizationRequest request)
    {
        var organization = await _organizationRepository
            .GetByIdWithIntegrationInstancesAsync(id);

        if (organization == null)
            throw new KeyNotFoundException("Organization not found.");

        var name = request.Name.Trim();

        if (await _organizationRepository.NameExistsAsync(name, id))
            throw new InvalidOperationException("An organization with this name already exists.");

        organization.Name = name;
        organization.Description = request.Description?.Trim();

        if (request.IntegrationInstances != null)
        {
            var assignments = await BuildIntegrationAssignmentsAsync(
                request.IntegrationInstances
            );

            await _organizationRepository.RemoveIntegrationAssignmentsAsync(
                organization.IntegrationInstances);

            organization.IntegrationInstances.Clear();

            foreach (var assignment in assignments)
            {
                organization.IntegrationInstances.Add(assignment);
            }
        }

        await _organizationRepository.UpdateAsync(organization);
        await _organizationRepository.SaveChangesAsync();
    }

    public async Task SetOrganizationStatusAsync(int id, bool isActive)
    {
        var organization = await _organizationRepository.GetByIdAsync(id);

        if (organization == null)
            throw new KeyNotFoundException("Organization not found.");

        // En az bir aktif organizasyon bulunmalı.
        if (!isActive)
        {
            var activeOrganizations =
                await _organizationRepository.GetAllAsync();

            if (activeOrganizations.Count(o => o.IsActive) <= 1)
            {
                throw new InvalidOperationException(
                    "At least one active organization must remain."
                );
            }
        }

        organization.IsActive = isActive;

        await _organizationRepository.UpdateAsync(organization);
        await _organizationRepository.SaveChangesAsync();
    }

    private async Task<List<OrganizationIntegrationInstance>> BuildIntegrationAssignmentsAsync(
    List<OrganizationIntegrationInstanceRequest> requests)
    {
        if (requests.GroupBy(x => x.IntegrationId).Any(g => g.Count() > 1))
        {
            throw new InvalidOperationException(
                "An organization can have only one instance per integration."
            );
        }

        if (requests.Any(x => x.IntegrationId <= 0 || x.IntegrationInstanceId <= 0))
        {
            throw new InvalidOperationException(
                "Invalid integration or instance ID."
            );
        }

        var instanceIds = requests
            .Select(x => x.IntegrationInstanceId)
            .Distinct()
            .ToList();

        var instances = await _integrationRepository
            .GetInstancesByIdsAsync(instanceIds);

        if (instances.Count != instanceIds.Count)
        {
            throw new InvalidOperationException(
                "One or more integration instances could not be found."
            );
        }

        var assignments = new List<OrganizationIntegrationInstance>();

        foreach (var request in requests)
        {
            var instance = instances.First(
                x => x.Id == request.IntegrationInstanceId
            );

            if (instance.IntegrationId != request.IntegrationId)
            {
                throw new InvalidOperationException(
                    "The selected instance does not belong to the specified integration."
                );
            }

            if (!instance.Integration.IsActive)
            {
                throw new InvalidOperationException(
                    $"The integration '{instance.Integration.Name}' is inactive."
                );
            }

            assignments.Add(new OrganizationIntegrationInstance
            {
                IntegrationId = instance.IntegrationId,
                IntegrationInstanceId = instance.Id,
                Integration = instance.Integration,
                IntegrationInstance = instance
            });
        }

        return assignments;
    }

    private async Task<OrganizationResponse> MapToResponseAsync(Organization organization)
    {
        return new OrganizationResponse
        {
            Id = organization.Id,
            Name = organization.Name,
            Description = organization.Description,
            IsActive = organization.IsActive,
            CreatedAt = organization.CreatedAt,
            IntegrationInstances = MapIntegrationInstances(organization),
            UserCount = await _organizationRepository.GetUserCountAsync(organization.Id),
            AssetCount = await _organizationRepository.GetAssetCountAsync(organization.Id)
        };
    }

    private static List<OrganizationIntegrationInstanceResponse> MapIntegrationInstances(
    Organization organization)
    {
        return organization.IntegrationInstances
            .Select(a => new OrganizationIntegrationInstanceResponse
            {
                IntegrationId = a.IntegrationId,
                IntegrationName = a.Integration.Name,
                IntegrationIsActive = a.Integration.IsActive,
                IntegrationInstanceId = a.IntegrationInstanceId,
                InstanceName = a.IntegrationInstance.Name,
                Endpoint = a.IntegrationInstance.Endpoint
            })
            .ToList();
    }
}