
namespace Application.Constants;

public static class PermissionCatalog
{
    public const string AssetsView = "assets.view";
    public const string AssetsCreate = "assets.create";
    public const string AssetsEdit = "assets.edit";
    public const string AssetsDelete = "assets.delete";
    public const string AssetsAssign = "assets.assign";

    public const string ScansView = "scans.view";
    public const string ScansStart = "scans.start";

    public const string FindingsView = "findings.view";
    public const string FindingsUpdateStatus = "findings.update_status";

    public const string SbomsView = "sboms.view";

    public const string UsersView = "users.view";
    public const string UsersManage = "users.manage";

    public const string AuditLogsView = "auditlogs.view";

    public const string ScheduledScansView = "scheduledscans.view";
    public const string ScheduledScansManage = "scheduledscans.manage";

    public const string SettingsView = "settings.view";
    public const string RolesManage = "roles.manage";

    public record PermissionDefinition(
        string Name,
        string Description,
        string Module
    );

    public static readonly List<PermissionDefinition> All =
    [
        new(AssetsView, "Assetleri görüntüleme", "Assets"),
        new(AssetsCreate, "Asset oluşturma", "Assets"),
        new(AssetsEdit, "Asset düzenleme", "Assets"),
        new(AssetsDelete, "Asset silme", "Assets"),
        new(AssetsAssign, "Asset atama", "Assets"),

        new(ScansView, "Taramaları görüntüleme", "Scans"),
        new(ScansStart, "Tarama başlatma", "Scans"),

        new(FindingsView, "Zafiyetleri görüntüleme", "Vulnerabilities"),
        new(FindingsUpdateStatus, "Zafiyet durumunu güncelleme", "Vulnerabilities"),

        new(SbomsView, "SBOM kayıtlarını görüntüleme", "SBOMs"),

        new(UsersView, "Kullanıcıları görüntüleme", "Users"),
        new(UsersManage, "Kullanıcı yönetimi", "Users"),

        new(AuditLogsView, "Audit log kayıtlarını görüntüleme", "Audit Logs"),

        new(ScheduledScansView, "Zamanlanmış taramaları görüntüleme", "Scheduled Scans"),
        new(ScheduledScansManage, "Zamanlanmış taramaları yönetme", "Scheduled Scans"),

        new(SettingsView, "Settings sayfasını görüntüleme", "Settings"),
        new(RolesManage, "Rolleri ve yetkileri yönetme", "Settings")
    ];
}
