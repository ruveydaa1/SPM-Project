using Microsoft.AspNetCore.Mvc;
using Application.DTOs.Sboms;
using Application.Interfaces;
using System.Text;
namespace SPM.Controllers;

[ApiController]
[Route("api/sboms")]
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
    public async Task<IActionResult> GetByAssetId(int assetId)
    {
        if (assetId <= 0)
        {
            return BadRequest(new { Message = "Invalid AssetId." });
        }

        var sboms = await _sbomService.GetByAssetIdAsync(assetId);

        return Ok(sboms);
    }

    [HttpGet("{id:int}/content")]
    public async Task<IActionResult> GetContent(int id)
    {
        var content = await _sbomService.GetContentAsync(id);

        if (content == null)
        {
            return NotFound(new { Message = "SBOM not found." });
        }

        return Content(content, "application/json", Encoding.UTF8);
    }

    [HttpGet("{id:int}/download")]
    public async Task<IActionResult> Download(int id)
    {
        var result = await _sbomService.GetDownloadAsync(id);

        if (result == null)
        {
            return NotFound(new { Message = "SBOM not found." });
        }

        return File(
            Encoding.UTF8.GetBytes(result.Value.Content),
            "application/json",
            result.Value.FileName);
    }
}