using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Application.Interfaces;
using Application.DTOs.Findings;
namespace UserManagement.Controllers;

[ApiController]
[Route("api/findings")]
[Authorize(Roles = "SuperAdmin,Admin,Developer,User")]
public class FindingController : ControllerBase
{
    private readonly IFindingService _findingService;
    private readonly IAssetService _assetService;

    public FindingController(IFindingService findingService, IAssetService assetService)
    {
        _findingService = findingService;
        _assetService = assetService;
    }

    // Sistemdeki tum vulnerability finding'lerini getirir.
    [HttpGet]
    [Authorize(Roles = "SuperAdmin,Admin,Developer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] FindingFilterDto filters)

    {
        var findings =
            await _findingService.GetFilteredAsync(filters);

        return Ok(findings);
    }

    // Belirli bir asset'in en son scan'ine ait finding'lerini getirir.
    [HttpGet("asset/{assetId:int}")]
    public async Task<IActionResult> GetByAssetId(int assetId)
    {
        var userIdValue = User.FindFirst(
            System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdValue, out var userId))
        {
            return Unauthorized();
        }

        var includeAll =
            User.IsInRole("SuperAdmin") ||
            User.IsInRole("Admin");

        var asset = await _assetService.GetAssetAsync(
            assetId,
            userId,
            includeAll
        );

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Asset not found or you do not have access."
            });
        }

        var findings =
            await _findingService.GetByAssetIdAsync(assetId);

        return Ok(findings);
    }

    // Belirli bir finding'i ID'sine gore getirir.

    [HttpGet("{id:int}")]
    [Authorize(Roles = "SuperAdmin,Admin,Developer,User")]
    public async Task<IActionResult> GetById(int id)
    {
        var finding =
            await _findingService.GetByIdAsync(id);

        if (finding == null)
        {
            return NotFound(new
            {
                message = "Finding not found."
            });
        }

        var userIdValue = User.FindFirst(
            System.Security.Claims.ClaimTypes.NameIdentifier)?.Value;

        if (!int.TryParse(userIdValue, out var userId))
        {
            return Unauthorized();
        }

        var includeAll =
            User.IsInRole("SuperAdmin") ||
            User.IsInRole("Admin");

        var asset = await _assetService.GetAssetAsync(
            finding.AssetId,
            userId,
            includeAll
        );

        if (asset == null)
        {
            return NotFound(new
            {
                message = "Finding not found or you do not have access."
            });
        }

        return Ok(new
        {
            finding.Id,
            finding.AssetId,
            finding.ScanRunId,
            finding.CheckId,
            finding.Identifier,
            finding.IdentifierType,
            finding.Title,
            finding.Path,
            finding.StartLine,
            finding.StartColumn,
            finding.EndLine,
            finding.EndColumn,
            finding.Message,
            finding.Category,
            finding.Severity,
            finding.PackageName,
            finding.InstalledVersion,
            finding.FixedVersion,
            finding.Status,
            finding.Confidence,
            finding.Impact,
            finding.Cwe,
            finding.Owasp,
            finding.VulnerabilityClass,
            finding.Reference,
            finding.CreatedAt,

            Asset = finding.Asset == null ? null : new
            {
                finding.Asset.Id,
                finding.Asset.Name
            },

            ScanRun = finding.ScanRun == null ? null : new
            {
                finding.ScanRun.Id,
                finding.ScanRun.Scanner,
                finding.ScanRun.Status,
                finding.ScanRun.Source,
                finding.ScanRun.StartedAt,
                finding.ScanRun.CompletedAt
            }
        });
    }
}