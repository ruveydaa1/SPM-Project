using Microsoft.EntityFrameworkCore.Migrations;
using Npgsql.EntityFrameworkCore.PostgreSQL.Metadata;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddIntegrationsAndInstances : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "integrations",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    description = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    logo = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    is_active = table.Column<bool>(type: "boolean", nullable: false, defaultValue: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_integrations", x => x.id);
                });

            migrationBuilder.CreateTable(
                name: "integration_instances",
                columns: table => new
                {
                    id = table.Column<int>(type: "integer", nullable: false)
                        .Annotation("Npgsql:ValueGenerationStrategy", NpgsqlValueGenerationStrategy.IdentityByDefaultColumn),
                    integration_id = table.Column<int>(type: "integer", nullable: false),
                    name = table.Column<string>(type: "character varying(200)", maxLength: 200, nullable: false),
                    endpoint = table.Column<string>(type: "character varying(500)", maxLength: 500, nullable: false),
                    deployment_type = table.Column<string>(type: "character varying(50)", maxLength: 50, nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_integration_instances", x => x.id);
                    table.ForeignKey(
                        name: "FK_integration_instances_integrations_integration_id",
                        column: x => x.integration_id,
                        principalTable: "integrations",
                        principalColumn: "id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.InsertData(
                table: "integrations",
                columns: new[] { "id", "description", "is_active", "logo", "name" },
                values: new object[,]
                {
                    { 1, "Static Application Security Testing (SAST)", true, "/integrations/semgrep.png", "Semgrep" },
                    { 2, "Vulnerability and SBOM scanning", true, "/integrations/trivy.png", "Trivy" },
                    { 3, "Secret detection and credential scanning", true, "/integrations/gitleaks.png", "Gitleaks" },
                    { 4, "Code quality and security analysis", true, "/integrations/sonarqube.png", "SonarQube" }
                });

            migrationBuilder.InsertData(
                table: "integration_instances",
                columns: new[] { "id", "deployment_type", "endpoint", "integration_id", "name" },
                values: new object[,]
                {
                    { 1, "Terminal", "localhost:5278", 1, "Semgrep Instance 1" },
                    { 2, "Docker", "localhost:5279", 2, "Trivy Instance 1" },
                    { 3, "Docker", "localhost:5280", 3, "Gitleaks Instance 1" },
                    { 4, "Docker", "localhost:5264", 4, "SonarQube Instance 1" }
                });

            migrationBuilder.CreateIndex(
                name: "IX_integration_instances_integration_id",
                table: "integration_instances",
                column: "integration_id");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "integration_instances");

            migrationBuilder.DropTable(
                name: "integrations");
        }
    }
}
