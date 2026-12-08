using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace UserManagement.Migrations
{
    /// <inheritdoc />
    public partial class AddAssetOwnershipAndAssignment : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "assigned_to_user_id",
                table: "assets",
                type: "integer",
                nullable: true);

            migrationBuilder.AddColumn<int>(
                name: "created_by_user_id",
                table: "assets",
                type: "integer",
                nullable: true);

            migrationBuilder.CreateIndex(
                name: "IX_assets_assigned_to_user_id",
                table: "assets",
                column: "assigned_to_user_id");

            migrationBuilder.CreateIndex(
                name: "IX_assets_created_by_user_id",
                table: "assets",
                column: "created_by_user_id");

            migrationBuilder.AddForeignKey(
                name: "FK_assets_users_assigned_to_user_id",
                table: "assets",
                column: "assigned_to_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);

            migrationBuilder.AddForeignKey(
                name: "FK_assets_users_created_by_user_id",
                table: "assets",
                column: "created_by_user_id",
                principalTable: "users",
                principalColumn: "id",
                onDelete: ReferentialAction.SetNull);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_assets_users_assigned_to_user_id",
                table: "assets");

            migrationBuilder.DropForeignKey(
                name: "FK_assets_users_created_by_user_id",
                table: "assets");

            migrationBuilder.DropIndex(
                name: "IX_assets_assigned_to_user_id",
                table: "assets");

            migrationBuilder.DropIndex(
                name: "IX_assets_created_by_user_id",
                table: "assets");

            migrationBuilder.DropColumn(
                name: "assigned_to_user_id",
                table: "assets");

            migrationBuilder.DropColumn(
                name: "created_by_user_id",
                table: "assets");
        }
    }
}
