using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class MakeSbomScanRunOptional : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_sboms_scan_runs_scan_run_id",
                table: "sboms");

            migrationBuilder.DropIndex(
                name: "IX_sboms_scan_run_id",
                table: "sboms");

            migrationBuilder.AlterColumn<int>(
                name: "scan_run_id",
                table: "sboms",
                type: "integer",
                nullable: true,
                oldClrType: typeof(int),
                oldType: "integer");

            migrationBuilder.CreateIndex(
                name: "IX_sboms_scan_run_id",
                table: "sboms",
                column: "scan_run_id",
                unique: true,
                filter: "scan_run_id IS NOT NULL");

            migrationBuilder.AddForeignKey(
                name: "FK_sboms_scan_runs_scan_run_id",
                table: "sboms",
                column: "scan_run_id",
                principalTable: "scan_runs",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_sboms_scan_runs_scan_run_id",
                table: "sboms");

            migrationBuilder.DropIndex(
                name: "IX_sboms_scan_run_id",
                table: "sboms");

            migrationBuilder.AlterColumn<int>(
                name: "scan_run_id",
                table: "sboms",
                type: "integer",
                nullable: false,
                defaultValue: 0,
                oldClrType: typeof(int),
                oldType: "integer",
                oldNullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_sboms_scan_run_id",
                table: "sboms",
                column: "scan_run_id",
                unique: true);

            migrationBuilder.AddForeignKey(
                name: "FK_sboms_scan_runs_scan_run_id",
                table: "sboms",
                column: "scan_run_id",
                principalTable: "scan_runs",
                principalColumn: "id",
                onDelete: ReferentialAction.Cascade);
        }
    }
}
