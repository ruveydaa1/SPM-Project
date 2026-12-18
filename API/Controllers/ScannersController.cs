using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "SuperAdmin,Admin,Developer,User")]
public class ScannersController : ControllerBase
{
    private readonly IIntegrationService _integrationService;

    public ScannersController(IIntegrationService integrationService)
    {
        _integrationService = integrationService;
    }

    [HttpGet]
    public async Task<IActionResult> GetScanners()
    {
        var integrations = await _integrationService.GetAllAsync();

        var activeScanners = integrations
            .Where(i => i.IsActive)
            .Select(i => i.Name)
            .ToList();

        return Ok(activeScanners);
    }
}
