using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddOrganizationIntegrationInstances : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropIndex(
                name: "IX_integration_instances_integration_id",
                table: "integration_instances");

            migrationBuilder.AddUniqueConstraint(
                name: "AK_integration_instances_integration_id_id",
                table: "integration_instances",
                columns: new[] { "integration_id", "id" });

            migrationBuilder.CreateTable(
                name: "organization_integration_instances",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    organization_id = table.Column<int>(type: "integer", nullable: false),
                    integration_id = table.Column<int>(type: "integer", nullable: false),
                    integration_instance_id = table.Column<int>(type: "integer", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_organization_integration_instances", x => x.id);
                    table.ForeignKey(
                        name: "FK_organization_integration_instances_integration_instances_in~",
                        columns: x => new { x.integration_id, x.integration_instance_id },
                        principalTable: "integration_instances",
                        principalColumns: new[] { "integration_id", "id" },
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_organization_integration_instances_integrations_integration~",
                        column: x => x.integration_id,
                        principalTable: "integrations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_organization_integration_instances_organizations_organizati~",
                        column: x => x.organization_id,
                        principalTable: "organizations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateIndex(
                name: "IX_organization_integration_instances_integration_id_integrati~",
                table: "organization_integration_instances",
                columns: new[] { "integration_id", "integration_instance_id" });

            migrationBuilder.CreateIndex(
                name: "IX_organization_integration_instances_organization_id_integrat~",
                table: "organization_integration_instances",
                columns: new[] { "organization_id", "integration_id" },
                unique: true);

            migrationBuilder.Sql("""
                INSERT INTO organization_integration_instances
                    (organization_id, integration_id, integration_instance_id)
                SELECT
                    id, 1, 1
                FROM organizations;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "organization_integration_instances");

            migrationBuilder.DropUniqueConstraint(
                name: "AK_integration_instances_integration_id_id",
                table: "integration_instances");

            migrationBuilder.CreateIndex(
                name: "IX_integration_instances_integration_id",
                table: "integration_instances",
                column: "integration_id");
        }
    }
}
