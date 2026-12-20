using System;
using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddOrganizations : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "organizations",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    description = table.Column<string>(type: "character varying(1000)", maxLength: 1000, nullable: true),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true),
                    created_at = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_organizations", x => x.id);
                });

            // Varsayılan organizasyonu oluştur.
            migrationBuilder.Sql("""
        INSERT INTO organizations (id, name, description, is_active, created_at)
        VALUES (1, 'Default Organization', 'Existing organization for migrated data', TRUE, CURRENT_TIMESTAMP);

        SELECT setval(
            pg_get_serial_sequence('organizations', 'id'),
            (SELECT MAX(id) FROM organizations),
            TRUE
        );
        """);

            // Önce nullable kolonlar eklenir.
            migrationBuilder.AddColumn<int>(
                name: "organization_id",
                table: "users",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "organization_id",
                table: "assets",
                type: "integer",
                nullable: true);

            // SuperAdmin dışındaki mevcut kullanıcıları varsayılan organizasyona ata.
            migrationBuilder.Sql("""
        UPDATE users
        SET organization_id = 1
        WHERE NOT EXISTS (
            SELECT 1
            FROM user_roles ur
            WHERE ur.user_id = users.id
              AND ur.role_id = 1
        );
        """);

            // Bütün mevcut Asset kayıtlarını varsayılan organizasyona ata.
            migrationBuilder.Sql("""
        UPDATE assets
        SET organization_id = 1;
        """);

            // Asset organizasyonu artık zorunlu.
            migrationBuilder.AlterColumn<int>(
                name: "organization_id",
                table: "assets",
                type: "integer",
                nullable: false,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_users_organization_id",
                table: "users",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "IX_assets_organization_id",
                table: "assets",
                column: "organization_id");

            migrationBuilder.CreateIndex(
                name: "IX_organizations_name",
                table: "organizations",
                column: "name",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_assets_organizations_organization_id",
                table: "assets",
                column: "organization_id",
                principalTable: "organizations",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);

            migrationBuilder.AddForeignKey(
                name: "FK_users_organizations_organization_id",
                table: "users",
                column: "organization_id",
                principalTable: "organizations",
                principalColumn: "id",
                onDelete: ReferentialAction.Restrict);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_assets_organizations_organization_id",
                table: "assets");

            migrationBuilder.DropForeignKey(
                name: "FK_users_organizations_organization_id",
                table: "users");

            migrationBuilder.DropTable(
                name: "organizations");

            migrationBuilder.DropIndex(
                name: "IX_users_organization_id",
                table: "users");

            migrationBuilder.DropIndex(
                name: "IX_assets_organization_id",
                table: "assets");

            migrationBuilder.DropColumn(
                name: "organization_id",
                table: "users");

            migrationBuilder.DropColumn(
                name: "organization_id",
                table: "assets");
        }
    }
}
