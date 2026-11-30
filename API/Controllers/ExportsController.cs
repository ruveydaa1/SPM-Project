using Microsoft.AspNetCore.Mvc;
using Npgsql;

namespace UserManagement.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ExportsController : ControllerBase
{
    private readonly IConfiguration _configuration;

    public ExportsController(IConfiguration configuration)
    {
        _configuration = configuration;
    }

    [HttpGet("{assetId}")]
    public IActionResult GetExport(string assetId)
    {
        using var conn = new NpgsqlConnection(_configuration.GetConnectionString("DefaultConnection"));
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT payload FROM exports WHERE asset_id = '" + assetId + "'";
        return Ok(cmd.ExecuteScalar());
    }
}
