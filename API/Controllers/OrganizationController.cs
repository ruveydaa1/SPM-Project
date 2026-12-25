using System.Security.Claims;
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
[Authorize(Roles = "SuperAdmin,Admin")]
public class OrganizationsController : ControllerBase
{
    private readonly IOrganizationService _organizationService;
    private readonly IAssetRepository _assetRepository;
    private readonly IUserRepository _userRepository;
    private readonly IConfiguration _configuration;

    public OrganizationsController(
        IOrganizationService organizationService,
        IAssetRepository assetRepository,
        IUserRepository userRepository,
        IConfiguration configuration)
    {
        _organizationService = organizationService;
        _assetRepository = assetRepository;
        _userRepository = userRepository;
        _configuration = configuration;
    }

    private async Task<int?> GetCurrentOrganizationIdAsync()
    {
        var userIdClaim = User.FindFirst(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdClaim?.Value, out var userId))
            return null;

        var currentUser = await _userRepository.GetByIdAsync(userId);
        return currentUser?.OrganizationId;
    }

    [HttpGet]
    public async Task<IActionResult> GetOrganizations()
    {
        if (User.IsInRole("SuperAdmin"))
        {
            var organizations = await _organizationService.GetOrganizationsAsync();
            return Ok(organizations);
        }

        var organizationId = await GetCurrentOrganizationIdAsync();
        if (!organizationId.HasValue)
            return Forbid();

        var organization = await _organizationService.GetOrganizationAsync(organizationId.Value);
        if (organization == null)
            return Ok(Array.Empty<object>());

        return Ok(new[] { organization });
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetOrganization(int id)
    {
        if (!User.IsInRole("SuperAdmin"))
        {
            var organizationId = await GetCurrentOrganizationIdAsync();
            if (!organizationId.HasValue || organizationId.Value != id)
                return Forbid();
        }

        var organization = await _organizationService.GetOrganizationAsync(id);

        if (organization == null)
            return NotFound(new { message = "Organization not found." });

        return Ok(organization);
    }

    [HttpPost]
    [Authorize(Roles = "SuperAdmin")]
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
    [Authorize(Roles = "SuperAdmin")]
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
    [Authorize(Roles = "SuperAdmin")]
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

        var organization = await _organizationService.GetOrganizationAsync(
            asset.OrganizationId);

        if (organization == null)
            return NotFound(new { message = "Organization not found." });

        var semgrepAssignment = organization.IntegrationInstances
            .FirstOrDefault(i =>
                string.Equals(
                    i.IntegrationName,
                    "Semgrep",
                    StringComparison.OrdinalIgnoreCase));

        return Ok(new
        {
            assetId = asset.Id,
            organizationId = asset.OrganizationId,
            isOrganizationActive = asset.Organization?.IsActive == true,

            isSemgrepActive = semgrepAssignment?.IntegrationIsActive == true,
            semgrepInstanceId = semgrepAssignment?.IntegrationInstanceId,
            semgrepEndpoint = semgrepAssignment?.Endpoint
        });
    }
}