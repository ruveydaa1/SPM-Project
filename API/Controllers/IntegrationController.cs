using Application.DTOs.Integration;
using Application.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace UserManagement.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "Admin,SuperAdmin")]
public class IntegrationsController : ControllerBase
{
    private readonly IIntegrationService _integrationService;

    public IntegrationsController(IIntegrationService integrationService)
    {
        _integrationService = integrationService;
    }

    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var integrations = await _integrationService.GetAllAsync();
        return Ok(integrations);
    }

    [HttpPut("{id}/status")]
    public async Task<IActionResult> UpdateStatus(
        int id,
        [FromBody] UpdateIntegrationStatusRequest request)
    {
        try
        {
            await _integrationService.UpdateStatusAsync(id, request.IsActive);
            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
    }

    [HttpPost("{id}/instances")]
    public async Task<IActionResult> AddInstance(
        int id,
        [FromBody] CreateIntegrationInstanceRequest request)
    {
        try
        {
            await _integrationService.AddInstanceAsync(id, request);
            return Ok(new { message = "Instance added successfully." });
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpPut("{id}/instances/{instanceId}")]
    public async Task<IActionResult> UpdateInstance(
        int id,
        int instanceId,
        [FromBody] UpdateIntegrationInstanceRequest request)
    {
        try
        {
            await _integrationService.UpdateInstanceAsync(id, instanceId, request);
            return NoContent();
        }
        catch (KeyNotFoundException ex)
        {
            return NotFound(new { message = ex.Message });
        }
        catch (ArgumentException ex)
        {
            return BadRequest(new { message = ex.Message });
        }
    }

    [HttpDelete("{id}/instances/{instanceId}")]
    public async Task<IActionResult> DeleteInstance(int id, int instanceId)
    {
        try
        {
            await _integrationService.DeleteInstanceAsync(id, instanceId);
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
}
