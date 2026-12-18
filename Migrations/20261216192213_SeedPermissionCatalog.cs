using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class SeedPermissionCatalog : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.InsertData(
                table: "permissions",
                columns: new[] { "Id", "Description", "Module", "Name" },
                values: new object[,]
                {
                    { 1, "Assetleri görüntüleme", "Assets", "assets.view" },
                    { 2, "Asset oluşturma", "Assets", "assets.create" },
                    { 3, "Asset düzenleme", "Assets", "assets.edit" },
                    { 4, "Asset silme", "Assets", "assets.delete" },
                    { 5, "Asset atama", "Assets", "assets.assign" },
                    { 6, "Taramaları görüntüleme", "Scans", "scans.view" },
                    { 7, "Tarama başlatma", "Scans", "scans.start" },
                    { 8, "Zafiyetleri görüntüleme", "Vulnerabilities", "findings.view" },
                    { 9, "Zafiyet durumunu güncelleme", "Vulnerabilities", "findings.update_status" },
                    { 10, "SBOM kayıtlarını görüntüleme", "SBOMs", "sboms.view" },
                    { 11, "Kullanıcıları görüntüleme", "Users", "users.view" },
                    { 12, "Kullanıcı yönetimi", "Users", "users.manage" },
                    { 13, "Audit log kayıtlarını görüntüleme", "Audit Logs", "auditlogs.view" },
                    { 14, "Zamanlanmış taramaları görüntüleme", "Scheduled Scans", "scheduledscans.view" },
                    { 15, "Zamanlanmış taramaları yönetme", "Scheduled Scans", "scheduledscans.manage" },
                    { 16, "Settings sayfasını görüntüleme", "Settings", "settings.view" },
                    { 17, "Rolleri ve yetkileri yönetme", "Settings", "roles.manage" }
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 1);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 2);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 3);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 4);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 5);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 6);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 7);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 8);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 9);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 10);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 11);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 12);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 13);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 14);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 15);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 16);

            migrationBuilder.DeleteData(
                table: "permissions",
                keyColumn: "Id",
                keyValue: 17);
        }
    }
}
