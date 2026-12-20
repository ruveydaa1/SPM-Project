using System.Security.Cryptography;
using System.Text;
using Application.DTOs;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Configuration;

namespace UserManagement.API.Controllers;

[ApiController]
[Route("api/organizations")]
[Authorize(Roles = "SuperAdmin")]
public class OrganizationsController : ControllerBase
{
    private readonly IOrganizationService _organizationService;
    private readonly IAssetRepository _assetRepository;
    private readonly IConfiguration _configuration;

    public OrganizationsController(
        IOrganizationService organizationService,
        IAssetRepository assetRepository,
        IConfiguration configuration)
    {
        _organizationService = organizationService;
        _assetRepository = assetRepository;
        _configuration = configuration;
    }

    [HttpGet]
    public async Task<IActionResult> GetOrganizations()
    {
        var organizations = await _organizationService.GetOrganizationsAsync();
        return Ok(organizations);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetOrganization(int id)
    {
        var organization = await _organizationService.GetOrganizationAsync(id);

        if (organization == null)
            return NotFound(new { message = "Organization not found." });

        return Ok(organization);
    }

    [HttpPost]
    public async Task<IActionResult> CreateOrganization(
        [FromBody] CreateOrganizationRequest request)
    {
        try
        {
            var id = await _organizationService.CreateOrganizationAsync(request);
            var organization = await _organizationService.GetOrganizationAsync(id);

            return CreatedAtAction(
                nameof(GetOrganization),
                new { id },
                organization);
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> UpdateOrganization(
        int id,
        [FromBody] UpdateOrganizationRequest request)
    {
        try
        {
            await _organizationService.UpdateOrganizationAsync(id, request);
            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return Conflict(new { message = ex.Message });
        }
    }

    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> UpdateOrganizationStatus(
        int id,
        [FromBody] UpdateOrganizationStatusRequest request)
    {
        try
        {
            await _organizationService.SetOrganizationStatusAsync(
                id,
                request.IsActive);

            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    // GET: api/organizations/internal/assets/5/status
    [AllowAnonymous]
    [HttpGet("internal/assets/{assetId:int}/status")]
    public async Task<IActionResult> GetAssetOrganizationStatus(int assetId)
    {
        var configuredApiKey =
            _configuration["InternalServices:ApiKey"];

        var providedApiKey =
            Request.Headers["X-Internal-Api-Key"].ToString();

        if (string.IsNullOrWhiteSpace(configuredApiKey) ||
            string.IsNullOrWhiteSpace(providedApiKey) ||
            !CryptographicOperations.FixedTimeEquals(
                Encoding.UTF8.GetBytes(configuredApiKey),
                Encoding.UTF8.GetBytes(providedApiKey)))
        {
            return Unauthorized();
        }

        var asset = await _assetRepository.GetByIdAsync(assetId);

        if (asset == null)
            return NotFound(new { message = "Asset not found." });

        return Ok(new
        {
            assetId = asset.Id,
            organizationId = asset.OrganizationId,
            isOrganizationActive = asset.Organization?.IsActive == true
        });
    }
}
