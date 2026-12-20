using Application.DTOs;
using Application.Interfaces;
using Domain.Entities;

namespace Application.Services;

public class OrganizationService : IOrganizationService
{
    private readonly IOrganizationRepository _organizationRepository;

    public OrganizationService(IOrganizationRepository organizationRepository)
    {
        _organizationRepository = organizationRepository;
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
            UserCount = userCounts.GetValueOrDefault(organization.Id),
            AssetCount = assetCounts.GetValueOrDefault(organization.Id)
        }).ToList();
    }

    public async Task<OrganizationResponse?> GetOrganizationAsync(int id)
    {
        var organization = await _organizationRepository.GetByIdAsync(id);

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

        await _organizationRepository.AddAsync(organization);
        await _organizationRepository.SaveChangesAsync();

        return organization.Id;
    }

    public async Task UpdateOrganizationAsync(int id, UpdateOrganizationRequest request)
    {
        var organization = await _organizationRepository.GetByIdAsync(id);

        if (organization == null)
            throw new KeyNotFoundException("Organization not found.");

        var name = request.Name.Trim();

        if (await _organizationRepository.NameExistsAsync(name, id))
            throw new InvalidOperationException("An organization with this name already exists.");

        organization.Name = name;
        organization.Description = request.Description?.Trim();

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

    private async Task<OrganizationResponse> MapToResponseAsync(Organization organization)
    {
        return new OrganizationResponse
        {
            Id = organization.Id,
            Name = organization.Name,
            Description = organization.Description,
            IsActive = organization.IsActive,
            CreatedAt = organization.CreatedAt,
            UserCount = await _organizationRepository.GetUserCountAsync(organization.Id),
            AssetCount = await _organizationRepository.GetAssetCountAsync(organization.Id)
        };
    }
}