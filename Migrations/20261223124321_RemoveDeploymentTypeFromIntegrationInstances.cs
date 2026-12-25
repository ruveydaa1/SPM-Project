using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class RemoveDeploymentTypeFromIntegrationInstances : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "deployment_type",
                table: "integration_instances");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "deployment_type",
                table: "integration_instances",
                type: "character varying(50)",
                maxLength: 50,
                nullable: false,
                defaultValue: "");

            migrationBuilder.UpdateData(
                table: "integration_instances",
                keyColumn: "id",
                keyValue: 1,
                column: "deployment_type",
                value: "Terminal");

            migrationBuilder.UpdateData(
                table: "integration_instances",
                keyColumn: "id",
                keyValue: 2,
                column: "deployment_type",
                value: "Docker");

            migrationBuilder.UpdateData(
                table: "integration_instances",
                keyColumn: "id",
                keyValue: 3,
                column: "deployment_type",
                value: "Docker");

            migrationBuilder.UpdateData(
                table: "integration_instances",
                keyColumn: "id",
                keyValue: 4,
                column: "deployment_type",
                value: "Docker");
        }
    }
}
