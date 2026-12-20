using Microsoft.AspNetCore.Mvc;
using Application.DTOs.Sboms;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Text;
namespace SPM.Controllers;

[ApiController]
[Route("api/sboms")]
[Authorize]
public class SbomController : ControllerBase
{
    private readonly ISbomService _sbomService;
    private readonly ISbomGenerationService _sbomGenerationService;

    public SbomController(
        ISbomService sbomService,
        ISbomGenerationService sbomGenerationService)
    {
        _sbomService = sbomService;
        _sbomGenerationService = sbomGenerationService;
    }

    [HttpPost]
    [Authorize(Policy = "Permission:scans.start")]
    public async Task<IActionResult> SaveSbom(
        [FromBody] SaveSbomRequest request)
    {
        try
        {
            var sbomId = await _sbomService.SaveSbomAsync(request);

            return Ok(new
            {
                Message = "SBOM başarıyla kaydedildi.",
                SbomId = sbomId
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpPost("generate")]
    [Authorize(Policy = "Permission:scans.start")]
    public async Task<IActionResult> GenerateSbom(
    [FromBody] GenerateSbomRequest request)
    {
        try
        {
            await _sbomGenerationService.GenerateSbomAsync(request);

            return Accepted(new
            {
                Message = "SBOM generation request successfully queued.",
                AssetId = request.AssetId
            });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(new { Message = ex.Message });
        }
    }

    [HttpGet("asset/{assetId:int}")]
    [Authorize(Policy = "Permission:sboms.view")]
    public async Task<IActionResult> GetByAssetId(int assetId)
    {
        if (assetId <= 0)
        {
            return BadRequest(new { Message = "Invalid AssetId." });
        }

        try
        {
            var sboms = await _sbomService.GetByAssetIdAsync(
                assetId,
                GetCurrentUserId(),
                CanViewAllSboms());

            return Ok(sboms);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("{id:int}/content")]
    [Authorize(Policy = "Permission:sboms.view")]
    public async Task<IActionResult> GetContent(int id)
    {
        try
        {
            var content = await _sbomService.GetContentAsync(
                id,
                GetCurrentUserId(),
                CanViewAllSboms());

            if (content == null)
                return NotFound(new { Message = "SBOM not found." });

            return Content(content, "application/json", Encoding.UTF8);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpGet("{id:int}/download")]
    [Authorize(Policy = "Permission:sboms.view")]
    public async Task<IActionResult> Download(int id)
    {
        try
        {
            var result = await _sbomService.GetDownloadAsync(
                id,
                GetCurrentUserId(),
                CanViewAllSboms());

            if (result == null)
                return NotFound(new { Message = "SBOM not found." });

            return File(
                Encoding.UTF8.GetBytes(result.Value.Content),
                "application/json",
                result.Value.FileName);
        }
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    private int? GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        return int.TryParse(userId, out var id) ? id : null;
    }

    private bool CanViewAllSboms()
    {
        return User.IsInRole("SuperAdmin") ||
               User.IsInRole("Admin");
    }
}