
namespace Domain.Entities;

public class Permission
{
    public int Id { get; set; }

    // Örnek: assets.view, assets.create, scans.start
    public string Name { get; set; } = string.Empty;

    // Yetkinin ekranda gösterilecek açıklaması
    public string Description { get; set; } = string.Empty;

    // Örnek: Assets, Scans, Vulnerabilities
    public string Module { get; set; } = string.Empty;

    public ICollection<RolePermission> RolePermissions { get; set; }
        = new List<RolePermission>();
}
