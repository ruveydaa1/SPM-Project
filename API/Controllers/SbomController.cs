using Microsoft.AspNetCore.Mvc;
using Application.DTOs.Sboms;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;

namespace SPM.Controllers;

[ApiController]
[Route("api/sboms")]
[Authorize]
public class SbomController : ControllerBase
{
    private readonly ISbomService _sbomService;
    private readonly ISbomGenerationService _sbomGenerationService;
    private readonly IConfiguration _configuration;
    private readonly IAssetService _assetService;

    public SbomController(
    ISbomService sbomService,
    ISbomGenerationService sbomGenerationService,
    IAssetService assetService,
    IConfiguration configuration)
    {
        _sbomService = sbomService;
        _sbomGenerationService = sbomGenerationService;
        _assetService = assetService;
        _configuration = configuration;
    }

    private int GetCurrentUserId()
    {
        var userId = User.FindFirstValue(ClaimTypes.NameIdentifier);

        if (!int.TryParse(userId, out var id))
            throw new UnauthorizedAccessException(
                "Kullanıcı bilgisi bulunamadı.");

        return id;
    }

    private bool IsSuperAdmin()
    {
        return User.IsInRole("SuperAdmin");
    }

    private async Task<bool> HasAssetAccessAsync(int assetId)
    {
        var asset = await _assetService.GetAssetAsync(
            assetId,
            GetCurrentUserId(),
            IsSuperAdmin());

        return asset != null;
    }

    private bool IsValidInternalApiKey()
    {
        var configuredApiKey =
            _configuration["InternalServices:ApiKey"];

        var providedApiKey =
            Request.Headers["X-Internal-Api-Key"].ToString();

        if (string.IsNullOrWhiteSpace(configuredApiKey) ||
            string.IsNullOrWhiteSpace(providedApiKey))
        {
            return false;
        }

        var configuredBytes = Encoding.UTF8.GetBytes(configuredApiKey);
        var providedBytes = Encoding.UTF8.GetBytes(providedApiKey);

        return CryptographicOperations.FixedTimeEquals(
            configuredBytes,
            providedBytes);
    }

    [AllowAnonymous]
    [HttpPost("internal/result")]
    public async Task<IActionResult> SaveInternalSbom(
        [FromBody] SaveSbomRequest request)
    {
        if (!IsValidInternalApiKey())
        {
            return Unauthorized(new
            {
                Message = "Invalid internal API key."
            });
        }

        try
        {
            var sbomId = await _sbomService.SaveInternalSbomAsync(request);

            return Ok(new
            {
                Message = "SBOM successfully received and saved.",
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
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, new { Message = ex.Message });
        }
    }

    [HttpPost]
    [Authorize(Policy = "Permission:scans.start")]
    public async Task<IActionResult> SaveSbom(
        [FromBody] SaveSbomRequest request)
    {
        try
        {
            var sbomId = await _sbomService.SaveSbomAsync(
                request,
                GetCurrentUserId(),
                IsSuperAdmin());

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
        catch (UnauthorizedAccessException)
        {
            return Forbid();
        }
    }

    [HttpPost("generate")]
    [Authorize(Policy = "Permission:scans.start")]
    public async Task<IActionResult> GenerateSbom(
        [FromBody] GenerateSbomRequest request)
    {
        try
        {
            if (!await HasAssetAccessAsync(request.AssetId))
            {
                return NotFound(new
                {
                    Message = "Asset bulunamadı veya erişim yetkiniz yok."
                });
            }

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
            return BadRequest(new
            {
                Message = "Invalid AssetId."
            });
        }

        try
        {
            var sboms = await _sbomService.GetByAssetIdAsync(
                assetId,
                GetCurrentUserId(),
                IsSuperAdmin());

            return Ok(sboms);
        }
        catch (UnauthorizedAccessException)
        {
            return NotFound(new
            {
                Message = "Asset not found or you do not have access."
            });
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
                IsSuperAdmin());

            if (content == null)
            {
                return NotFound(new
                {
                    Message = "SBOM not found."
                });
            }

            return Content(content, "application/json", Encoding.UTF8);
        }
        catch (UnauthorizedAccessException)
        {
            return NotFound(new
            {
                Message = "SBOM not found or you do not have access."
            });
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
                IsSuperAdmin());

            if (result == null)
            {
                return NotFound(new
                {
                    Message = "SBOM not found."
                });
            }

            return File(
                Encoding.UTF8.GetBytes(result.Value.Content),
                "application/json",
                result.Value.FileName);
        }
        catch (UnauthorizedAccessException)
        {
            return NotFound(new
            {
                Message = "SBOM not found or you do not have access."
            });
        }
    }
}
