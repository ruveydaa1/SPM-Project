using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddAuditLogOrganization : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "organization_id",
                table: "audit_logs",
                type: "integer",
                nullable: true);


            migrationBuilder.Sql("""
    -- Asset işlemlerini doğrudan hedef asset üzerinden eşleştir.
    UPDATE audit_logs al
    SET organization_id = a.organization_id
    FROM assets a
    WHERE al.organization_id IS NULL
      AND al.entity_type = 'Asset'
      AND al.entity_id = a.id;

    -- Scan işlemlerini ScanRun üzerinden asset organizasyonuna bağla.
    UPDATE audit_logs al
    SET organization_id = a.organization_id
    FROM scan_runs sr
    INNER JOIN assets a ON a.id = sr.asset_id
    WHERE al.organization_id IS NULL
      AND al.entity_type = 'Scan'
      AND al.entity_id = sr.id;

    -- FindingTracking işlemlerini hedef asset üzerinden eşleştir.
    UPDATE audit_logs al
    SET organization_id = a.organization_id
    FROM finding_trackings ft
    INNER JOIN assets a ON a.id = ft.asset_id
    WHERE al.organization_id IS NULL
      AND al.entity_type = 'FindingTracking'
      AND al.entity_id = ft."Id";

    -- User işlemlerini hedef kullanıcının organizasyonuna bağla.
    UPDATE audit_logs al
    SET organization_id = u.organization_id
    FROM users u
    WHERE al.organization_id IS NULL
      AND al.entity_type = 'User'
      AND al.entity_id = u.id;

    -- Hedef kayıt üzerinden eşleşmeyenlerde işlemi yapan kullanıcıyı kullan.
    UPDATE audit_logs al
    SET organization_id = u.organization_id
    FROM users u
    WHERE al.organization_id IS NULL
      AND al.user_id = u.id;
    """);
            migrationBuilder.CreateIndex(
                name: "IX_audit_logs_organization_id",
                table: "audit_logs",
                column: "organization_id");

            migrationBuilder.AddForeignKey(
                name: "FK_audit_logs_organizations_organization_id",
                table: "audit_logs",
                column: "organization_id",
                principalTable: "organizations",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_audit_logs_organizations_organization_id",
                table: "audit_logs");

            migrationBuilder.DropIndex(
                name: "IX_audit_logs_organization_id",
                table: "audit_logs");

            migrationBuilder.DropColumn(
                name: "organization_id",
                table: "audit_logs");
        }
    }
}
